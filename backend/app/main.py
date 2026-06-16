"""FastAPI application entry point."""

import asyncio
import hmac
import os
import secrets
from contextlib import asynccontextmanager
from datetime import datetime, timedelta, timezone

from beanie import PydanticObjectId
from fastapi import Depends, FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.httpsredirect import HTTPSRedirectMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from jose import JWTError, jwt

from slowapi import _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded

from app.config import get_settings
from app.database import init_db
from app.ratelimit import limiter
from app.models.models import ActiveSession
from app.deps import (
    require_school_admin,
    require_super_admin,
    TOKEN_COOKIE,
    ADMIN_TOKEN_COOKIE,
    SUPER_ADMIN_TOKEN_COOKIE,
)
from app.routers import (
    admin_candidates,
    admin_cars,
    admin_courses,
    admin_dashboard,
    admin_exams,
    admin_insights,
    admin_logs,
    admin_notifications,
    admin_planning,
    admin_questions,
    admin_school_admins,
    admin_schools,
    admin_settings,
    super_admin_notifications,
    auth,
    auth_mobile,
    candidate,
    candidate_courses,
    candidate_notifications,
    profile,
    support,
)


async def _auto_deactivate_loop():
    """Background tasks: deactivate expired candidates + generate exam reminders."""
    from app.models.models import ExamSchedule, Notification, User
    while True:
        try:
            # 1. Deactivate candidates active for more than 30 days
            cutoff = datetime.now(timezone.utc) - timedelta(days=30)
            await User.find(
                User.role == "candidate",
                User.status == "active",
                User.created_at <= cutoff,
            ).update({"$set": {"status": "inactive", "updated_at": datetime.now(timezone.utc)}})

            # 2. Generate exam reminders (48h and 24h before)
            now = datetime.now(timezone.utc)
            for hours, label in [(48, "48h"), (24, "24h")]:
                window_start = now + timedelta(hours=hours - 1)
                window_end = now + timedelta(hours=hours + 1)
                exams = await ExamSchedule.find(
                    ExamSchedule.status == "scheduled",
                    ExamSchedule.exam_date >= window_start.isoformat(),
                    ExamSchedule.exam_date <= window_end.isoformat(),
                ).to_list()
                for ex in exams:
                    # Skip if already notified for this window
                    existing = await Notification.find_one(
                        Notification.user_id == ex.user_id,
                        Notification.type == "exam_reminder",
                        {"message": {"$regex": f"({label})"}},
                    )
                    if not existing:
                        await Notification(
                            user_id=ex.user_id,
                            title="Rappel d'examen",
                            message=f"Votre examen est prévu dans {label}. Date: {ex.exam_date}",
                            type="exam_reminder",
                        ).insert()
        except Exception as exc:
            import logging
            logging.getLogger(__name__).exception("Auto-deactivate loop error: %s", exc)
        await asyncio.sleep(60 * 60)  # run every hour


@asynccontextmanager
async def lifespan(app: FastAPI):
    await init_db()
    task = asyncio.create_task(_auto_deactivate_loop())
    yield
    task.cancel()


app = FastAPI(title="Massar API", lifespan=lifespan)
settings = get_settings()

# Rate limiting (slowapi). Per-route limits are declared on the auth/public
# endpoints; this registers the limiter + the 429 handler.
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

if settings.FORCE_HTTPS:
    app.add_middleware(HTTPSRedirectMiddleware)

# CORS – origins come from ALLOWED_ORIGINS (set your real domain in production).
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

CSRF_EXEMPT_PATHS = {
    "/api/login",
    "/api/admin/login",
    "/api/super-admin/login",
    "/api/register",
    "/api/logout",
    "/api/forgot-password",
    "/api/reset-password",
    "/api/health",
}
ADMIN_WRITE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}
ADMIN_WRITE_PREFIXES = ("/api/super-admin",)
ADMIN_WRITE_EXEMPT_PATHS = {
    "/api/super-admin/login",
}
# Low-risk super-admin writes that should NOT require a password step-up
# (e.g. approving/rejecting type-change requests from the notification bell).
ADMIN_WRITE_EXEMPT_PREFIXES = (
    "/api/super-admin/notifications",
)


def _get_auth_token(request: Request) -> str | None:
    for cookie_name in (TOKEN_COOKIE, ADMIN_TOKEN_COOKIE, SUPER_ADMIN_TOKEN_COOKIE):
        token = request.cookies.get(cookie_name)
        if token:
            return token
    return None


def _token_seconds_remaining(token: str) -> int | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return None

    exp = payload.get("exp")
    if isinstance(exp, datetime):
        expires_at = exp if exp.tzinfo else exp.replace(tzinfo=timezone.utc)
    elif isinstance(exp, (int, float)):
        expires_at = datetime.fromtimestamp(exp, tz=timezone.utc)
    else:
        return None

    return max(0, int((expires_at - datetime.now(timezone.utc)).total_seconds()))


def _set_csrf_cookie(response, max_age: int | None = None) -> None:
    response.set_cookie(
        settings.CSRF_COOKIE_NAME,
        secrets.token_urlsafe(32),
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.COOKIE_PATH,
        domain=settings.COOKIE_DOMAIN,
        max_age=max_age,
    )


def _is_admin_write_request(request: Request) -> bool:
    path = request.url.path.rstrip("/") or "/"
    if request.method not in ADMIN_WRITE_METHODS:
        return False
    if path in ADMIN_WRITE_EXEMPT_PATHS:
        return False
    if path.startswith(ADMIN_WRITE_EXEMPT_PREFIXES):
        return False
    return path.startswith(ADMIN_WRITE_PREFIXES)


async def _has_recent_admin_password_confirmation(request: Request) -> bool:
    token = request.cookies.get(SUPER_ADMIN_TOKEN_COOKIE)
    if not token:
        return False
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return False

    user_id = payload.get("sub")
    session_id = payload.get("sid")
    if not user_id or not session_id:
        return False
    try:
        uid = PydanticObjectId(user_id)
    except Exception:
        return False

    active = await ActiveSession.find_one(
        ActiveSession.user_id == uid,
        ActiveSession.session_token == session_id,
    )
    if not active:
        return False

    confirmed_at = getattr(active, "password_confirmed_at", None)
    if confirmed_at is None:
        return False
    if confirmed_at.tzinfo is None:
        confirmed_at = confirmed_at.replace(tzinfo=timezone.utc)

    return (datetime.now(timezone.utc) - confirmed_at) <= timedelta(
        seconds=settings.ADMIN_PASSWORD_CONFIRM_WINDOW_SECONDS
    )


@app.middleware("http")
async def csrf_middleware(request: Request, call_next):
    if request.method in {"POST", "PUT", "PATCH", "DELETE"} and request.url.path.startswith("/api"):
        if request.url.path not in CSRF_EXEMPT_PATHS:
            has_auth_cookie = _get_auth_token(request) is not None
            if has_auth_cookie:
                csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
                csrf_header = request.headers.get(settings.CSRF_HEADER_NAME)
                if (
                    not csrf_cookie
                    or not csrf_header
                    or not hmac.compare_digest(csrf_cookie, csrf_header)
                ):
                    return JSONResponse(status_code=403, content={"detail": "CSRF token missing or invalid"})
    response = await call_next(request)

    if request.method in {"GET", "HEAD"} and request.url.path.startswith("/api"):
        token = _get_auth_token(request)
        has_csrf_cookie = request.cookies.get(settings.CSRF_COOKIE_NAME)
        if token and not has_csrf_cookie:
            _set_csrf_cookie(response, _token_seconds_remaining(token))

    return response


@app.middleware("http")
async def admin_step_up_middleware(request: Request, call_next):
    if _is_admin_write_request(request):
        if not await _has_recent_admin_password_confirmation(request):
            return JSONResponse(status_code=403, content={"detail": "Password confirmation required"})
    return await call_next(request)


@app.middleware("http")
async def security_headers_middleware(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "SAMEORIGIN"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=(), geolocation=()"
    proto = request.headers.get("x-forwarded-proto", request.url.scheme).lower()
    if proto == "https":
        response.headers["Strict-Transport-Security"] = "max-age=31536000; includeSubDomains"
    return response

# ─── API routers (all prefixed with /api) ─────────────────
API_PREFIX = "/api"
ADMIN_PREFIX = "/api/admin"
SUPER_ADMIN_PREFIX = "/api/super-admin"

app.include_router(auth.router, prefix=API_PREFIX)
app.include_router(auth_mobile.router, prefix=API_PREFIX)

# Shared admin routes — school admin at /api/admin, super admin at /api/super-admin
_shared = [admin_dashboard.router, admin_candidates.router, admin_insights.router]
for r in _shared:
    app.include_router(r, prefix=ADMIN_PREFIX, dependencies=[Depends(require_school_admin)])
    app.include_router(r, prefix=SUPER_ADMIN_PREFIX, dependencies=[Depends(require_super_admin)])

# School admin–only routes (exams, cars, driving-lesson planning, notifications)
app.include_router(admin_exams.router, prefix=ADMIN_PREFIX, dependencies=[Depends(require_school_admin)])
app.include_router(admin_cars.router, prefix=ADMIN_PREFIX, dependencies=[Depends(require_school_admin)])
app.include_router(admin_planning.router, prefix=ADMIN_PREFIX, dependencies=[Depends(require_school_admin)])
app.include_router(admin_notifications.router, prefix=ADMIN_PREFIX, dependencies=[Depends(require_school_admin)])

# Super admin–only routes (questions, courses, schools, school-admins)
app.include_router(admin_questions.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(admin_courses.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(admin_schools.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(admin_school_admins.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(admin_logs.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(admin_settings.router, prefix=SUPER_ADMIN_PREFIX)
app.include_router(super_admin_notifications.router, prefix=SUPER_ADMIN_PREFIX)

# Candidate & profile
app.include_router(candidate.router, prefix=API_PREFIX)
app.include_router(candidate_courses.router, prefix=API_PREFIX)
app.include_router(candidate_notifications.router, prefix=API_PREFIX)
app.include_router(profile.router, prefix=API_PREFIX)
app.include_router(support.router, prefix=API_PREFIX)

# ─── Static / uploads ─────────────────
uploads_dir = os.path.join(os.path.dirname(__file__), "..", "uploads")
os.makedirs(uploads_dir, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=uploads_dir), name="uploads")


@app.get("/api/health")
async def health():
    return {"status": "ok"}
