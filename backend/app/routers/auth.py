import secrets

from fastapi import APIRouter, Depends, HTTPException, Request, Response
from beanie import PydanticObjectId
from jose import JWTError, jwt

from app.config import get_settings
from app.ratelimit import limiter
from app.deps import (
    hash_password,
    verify_password,
    create_access_token,
    decode_token,
    clear_user_sessions,
    get_current_user,
    hash_session_verifier,
    normalize_device_id,
    require_school_admin,
    require_super_admin,
    TOKEN_COOKIE,
    ADMIN_TOKEN_COOKIE,
    SUPER_ADMIN_TOKEN_COOKIE,
)
from app.models.models import ActiveSession, AutoSchool, LoginLog, User
from app.schemas.schemas import (
    LoginRequest,
    LoginResponse,
    RegisterRequest,
    ForgotPasswordRequest,
    ResetPasswordRequest,
    ConfirmPasswordRequest,
    UserOut,
)

from datetime import datetime, timezone

router = APIRouter(tags=["auth"])
settings = get_settings()
MAX_DISTINCT_DEVICES = 3


def _get_auth_token(request: Request) -> str | None:
    for cookie_name in (SUPER_ADMIN_TOKEN_COOKIE, ADMIN_TOKEN_COOKIE, TOKEN_COOKIE):
        token = request.cookies.get(cookie_name)
        if token:
            return token
    return None


def _parse_device(ua: str) -> tuple[str, str]:
    """Return (device_type, os) from a User-Agent string."""
    ua_lower = ua.lower()
    # OS detection
    if "windows" in ua_lower:
        os_name = "Windows"
    elif "macintosh" in ua_lower or "mac os" in ua_lower:
        os_name = "macOS"
    elif "android" in ua_lower:
        os_name = "Android"
    elif "iphone" in ua_lower or "ipad" in ua_lower:
        os_name = "iOS"
    elif "linux" in ua_lower:
        os_name = "Linux"
    else:
        os_name = "Inconnu"
    # Device type
    if "mobile" in ua_lower or "android" in ua_lower or "iphone" in ua_lower:
        device = "Mobile"
    elif "ipad" in ua_lower or "tablet" in ua_lower:
        device = "Tablette"
    else:
        device = "PC"
    return device, os_name


def _max_age_seconds(remember: bool) -> int:
    if remember:
        return 60 * 60 * 24 * 30
    return settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60


def _set_auth_cookie(response: Response, cookie_name: str, token: str, remember: bool):
    response.set_cookie(
        cookie_name,
        token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.COOKIE_PATH,
        domain=settings.COOKIE_DOMAIN,
        max_age=_max_age_seconds(remember),
    )


def _set_csrf_cookie(response: Response, remember: bool):
    csrf_token = secrets.token_urlsafe(32)
    response.set_cookie(
        settings.CSRF_COOKIE_NAME,
        csrf_token,
        httponly=False,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.COOKIE_PATH,
        domain=settings.COOKIE_DOMAIN,
        max_age=_max_age_seconds(remember),
    )


def _set_session_verifier_cookie(response: Response, verifier: str, remember: bool):
    response.set_cookie(
        settings.SESSION_VERIFIER_COOKIE_NAME,
        verifier,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        path=settings.COOKIE_PATH,
        domain=settings.COOKIE_DOMAIN,
        max_age=_max_age_seconds(remember),
    )


def _delete_cookie(response: Response, name: str):
    response.delete_cookie(name, path=settings.COOKIE_PATH, domain=settings.COOKIE_DOMAIN)


async def _enforce_device_limit(user: User, request: Request):
    current_device_id = normalize_device_id(request.headers.get("x-device-id"))
    if not current_device_id:
        return

    logs = await LoginLog.find(
        LoginLog.user_id == user.id,
        LoginLog.action == "login",
    ).to_list()
    known_device_ids = {
        normalized
        for log in logs
        if (normalized := normalize_device_id(log.device_id or log.mac_address))
    }

    # Allow up to 3 different devices. The 4th new one deactivates the account.
    if current_device_id not in known_device_ids and len(known_device_ids) >= MAX_DISTINCT_DEVICES:
        was_active = user.status == "active"
        user.status = "inactive"
        user.updated_at = datetime.now(timezone.utc)
        await user.save()
        await clear_user_sessions(user.id)
        # Decrement school's max_candidates on auto-deactivation
        if was_active and user.role == "candidate" and user.auto_school_id:
            school = await AutoSchool.get(user.auto_school_id)
            if school and school.max_candidates > 0:
                school.max_candidates -= 1
                await school.save()
        raise HTTPException(
            status_code=403,
            detail={"errors": {"email": ["Compte desactive : plus de 3 appareils detectes."]}},
        )


async def _record_login(user: User, request: Request):
    ua = request.headers.get("user-agent", "")
    device_type, os_name = _parse_device(ua)
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "unknown")
    if "," in ip:
        ip = ip.split(",")[0].strip()
    device_id = normalize_device_id(request.headers.get("x-device-id"))
    await LoginLog(
        user_id=user.id,
        user_name=user.name,
        user_email=user.email or "",
        user_role=user.role,
        action="login",
        device_type=device_type,
        ip_address=ip,
        device_id=device_id,
        os=os_name,
        user_agent=ua,
    ).insert()


def _user_out(u: User) -> dict:
    return UserOut(id=str(u.id), name=u.name, email=u.email, phone=u.phone,
                   role=u.role, status=u.status, gender=u.gender,
                   account_type=getattr(u, "account_type", "code"),
                   profile_avatar_url=u.profile_avatar_url).model_dump()


async def _check_and_create_session(user: User, request: Request, remember: bool) -> tuple[str, str, str]:
    """Rotate single-device session and return (token, session_id, session_verifier)."""
    # Clean expired sessions first.
    await ActiveSession.find(
        ActiveSession.user_id == user.id,
        ActiveSession.expires_at < datetime.now(timezone.utc),
    ).delete()
    # Single-device policy: new login invalidates any previous session(s).
    await ActiveSession.find(ActiveSession.user_id == user.id).delete()

    token, session_id, expires_at = create_access_token(user.id, remember)
    session_verifier = secrets.token_urlsafe(32)
    ua = request.headers.get("user-agent", "")
    device_type, _ = _parse_device(ua)
    ip = request.headers.get("x-forwarded-for", request.client.host if request.client else "unknown")
    if "," in ip:
        ip = ip.split(",")[0].strip()
    device_id = normalize_device_id(request.headers.get("x-device-id"))
    await ActiveSession(
        user_id=user.id,
        session_token=session_id,
        session_verifier_hash=hash_session_verifier(session_verifier),
        device_type=device_type,
        device_id=device_id,
        ip_address=ip,
        user_agent=ua,
        password_confirmed_at=datetime.now(timezone.utc),
        expires_at=expires_at,
    ).insert()
    return token, session_id, session_verifier

async def _find_user_by_email_or_phone(identifier: str):
    """Find a user by email or phone number."""
    user = await User.find_one(User.email == identifier)
    if not user:
        user = await User.find_one(User.phone == identifier)
    return user


async def _mark_password_confirmed_for_current_session(request: Request) -> None:
    token = _get_auth_token(request)
    if not token:
        return
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        return
    user_id = payload.get("sub")
    session_id = payload.get("sid")
    if not user_id or not session_id:
        return
    try:
        uid = PydanticObjectId(user_id)
    except Exception:
        return
    active = await ActiveSession.find_one(
        ActiveSession.user_id == uid,
        ActiveSession.session_token == session_id,
    )
    if not active:
        return
    active.password_confirmed_at = datetime.now(timezone.utc)
    await active.save()


@router.post("/login", response_model=LoginResponse)
@limiter.limit("60/minute")
async def login(body: LoginRequest, request: Request, response: Response):
    user = await _find_user_by_email_or_phone(body.email)
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Invalid credentials"]}})
    if user.role in ("admin", "super_admin"):
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Use admin login"]}})
    if user.status != "active":
        raise HTTPException(status_code=403, detail={"errors": {"email": ["Votre compte n'est pas encore activÃƒÆ’Ã‚Â©"]}})
    await _enforce_device_limit(user, request)
    token, _, session_verifier = await _check_and_create_session(user, request, body.remember)
    _delete_cookie(response, ADMIN_TOKEN_COOKIE)
    _delete_cookie(response, SUPER_ADMIN_TOKEN_COOKIE)
    _set_auth_cookie(response, TOKEN_COOKIE, token, body.remember)
    _set_session_verifier_cookie(response, session_verifier, body.remember)
    _set_csrf_cookie(response, body.remember)
    await _record_login(user, request)
    return {"user": _user_out(user)}


@router.post("/admin/login", response_model=LoginResponse)
@limiter.limit("60/minute")
async def admin_login(body: LoginRequest, request: Request, response: Response):
    user = await _find_user_by_email_or_phone(body.email)
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Invalid credentials"]}})
    if user.role != "admin":
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Not a school admin account"]}})
    if user.status != "active":
        raise HTTPException(status_code=403, detail={"errors": {"email": ["Compte desactive"]}})
    await _enforce_device_limit(user, request)
    token, _, session_verifier = await _check_and_create_session(user, request, body.remember)
    _delete_cookie(response, TOKEN_COOKIE)
    _delete_cookie(response, SUPER_ADMIN_TOKEN_COOKIE)
    _set_auth_cookie(response, ADMIN_TOKEN_COOKIE, token, body.remember)
    _set_session_verifier_cookie(response, session_verifier, body.remember)
    _set_csrf_cookie(response, body.remember)
    await _record_login(user, request)
    return {"user": _user_out(user)}


@router.post("/super-admin/login", response_model=LoginResponse)
@limiter.limit("60/minute")
async def super_admin_login(body: LoginRequest, request: Request, response: Response):
    user = await _find_user_by_email_or_phone(body.email)
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Invalid credentials"]}})
    if user.role != "super_admin":
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Not a super admin account"]}})
    if user.status != "active":
        raise HTTPException(status_code=403, detail={"errors": {"email": ["Compte desactive"]}})
    await _enforce_device_limit(user, request)
    token, _, session_verifier = await _check_and_create_session(user, request, body.remember)
    _delete_cookie(response, TOKEN_COOKIE)
    _delete_cookie(response, ADMIN_TOKEN_COOKIE)
    _set_auth_cookie(response, SUPER_ADMIN_TOKEN_COOKIE, token, body.remember)
    _set_session_verifier_cookie(response, session_verifier, body.remember)
    _set_csrf_cookie(response, body.remember)
    await _record_login(user, request)
    return {"user": _user_out(user)}


@router.post("/register", response_model=LoginResponse)
@limiter.limit("15/minute")
async def register(body: RegisterRequest, request: Request, response: Response):
    if body.password != body.password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Passwords don't match"]}})
    existing = await User.find_one(User.email == body.email)
    if existing:
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
    user = User(
        name=body.name, email=body.email,
        password_hash=hash_password(body.password),
        role="candidate", status="active",
    )
    await user.insert()
    token, session_id, expires_at = create_access_token(user.id)
    session_verifier = secrets.token_urlsafe(32)
    await ActiveSession(
        user_id=user.id,
        session_token=session_id,
        session_verifier_hash=hash_session_verifier(session_verifier),
        device_type="PC",
        device_id=normalize_device_id(request.headers.get("x-device-id")),
        password_confirmed_at=datetime.now(timezone.utc),
        expires_at=expires_at,
    ).insert()
    _set_auth_cookie(response, TOKEN_COOKIE, token, remember=False)
    _set_session_verifier_cookie(response, session_verifier, remember=False)
    _set_csrf_cookie(response, remember=False)
    return {"user": _user_out(user)}


@router.post("/forgot-password")
@limiter.limit("6/minute")
async def forgot_password(body: ForgotPasswordRequest, request: Request):
    return {"status": "Reset link sent if email exists"}


@router.post("/reset-password", status_code=204)
@limiter.limit("12/minute")
async def reset_password(body: ResetPasswordRequest, request: Request):
    if body.password != body.password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Passwords don't match"]}})
    user = await User.find_one(User.email == body.email)
    if not user:
        raise HTTPException(status_code=422, detail={"errors": {"email": ["User not found"]}})
    user.password_hash = hash_password(body.password)
    await user.save()


@router.post("/confirm-password", status_code=204)
async def confirm_password(body: ConfirmPasswordRequest, request: Request, user: User = Depends(get_current_user)):
    if not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Invalid password"]}})
    await _mark_password_confirmed_for_current_session(request)


@router.post("/logout", status_code=204)
async def logout(request: Request, response: Response):
    for cookie_name in (TOKEN_COOKIE, ADMIN_TOKEN_COOKIE, SUPER_ADMIN_TOKEN_COOKIE):
        token = request.cookies.get(cookie_name)
        if token:
            user_id = decode_token(token)
            if user_id:
                await ActiveSession.find(
                    ActiveSession.user_id == PydanticObjectId(user_id)
                ).delete()
    _delete_cookie(response, TOKEN_COOKIE)
    _delete_cookie(response, ADMIN_TOKEN_COOKIE)
    _delete_cookie(response, SUPER_ADMIN_TOKEN_COOKIE)
    _delete_cookie(response, settings.SESSION_VERIFIER_COOKIE_NAME)
    _delete_cookie(response, settings.CSRF_COOKIE_NAME)


@router.get("/user")
async def current_user(user: User = Depends(get_current_user)):
    return _user_out(user)


@router.get("/admin/user")
async def current_admin_user(user: User = Depends(require_school_admin)):
    return _user_out(user)


@router.get("/super-admin/user")
async def current_super_admin_user(user: User = Depends(require_super_admin)):
    return _user_out(user)


@router.post("/super-admin/force-logout/{target_id}", status_code=204)
async def force_logout_user(target_id: str, user: User = Depends(require_super_admin)):
    """Super admin can force-disconnect any other user."""
    try:
        tid = PydanticObjectId(target_id)
    except Exception:
        raise HTTPException(status_code=422, detail="Invalid user id")
    target = await User.get(tid)
    if not target:
        raise HTTPException(status_code=404, detail="User not found")
    if target.role == "super_admin":
        raise HTTPException(status_code=403, detail="Cannot force-logout a super admin")
    await clear_user_sessions(tid)
    return None





