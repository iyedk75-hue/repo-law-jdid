"""Mobile (native app) authentication.

The web app authenticates with HTTP-only cookies + CSRF + a session-verifier
cookie. Native apps cannot use cookies that way, so these endpoints return the
JWT access token and the session verifier in the JSON body. The mobile client
then sends them on every request as:

    Authorization: Bearer <access_token>
    X-Session-Verifier: <session_verifier>
    X-Device-Id: <stable device id>

All the single-device / 3-device-limit / session-rotation security is reused
unchanged from the web login flow (see app.routers.auth helpers).
"""

from fastapi import APIRouter, Depends, HTTPException, Request
from jose import JWTError, jwt

from app.config import get_settings
from app.ratelimit import limiter
from app.deps import get_current_user_bearer, clear_user_sessions, verify_password
from app.models.models import ActiveSession, User
from app.schemas.schemas import LoginRequest
from app.routers.auth import (
    _find_user_by_email_or_phone,
    _enforce_device_limit,
    _check_and_create_session,
    _record_login,
    _user_out,
)

router = APIRouter(prefix="/mobile", tags=["auth-mobile"])
settings = get_settings()


def _token_response(user: User, token: str, session_verifier: str) -> dict:
    return {
        "user": _user_out(user),
        "access_token": token,
        "session_verifier": session_verifier,
        "token_type": "bearer",
    }


async def _do_login(body: LoginRequest, request: Request, expected_role: str) -> dict:
    user = await _find_user_by_email_or_phone(body.email)
    if not user or not verify_password(body.password, user.password_hash):
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Invalid credentials"]}})
    if user.role != expected_role:
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Wrong login for this account type"]}})
    if user.status != "active":
        raise HTTPException(status_code=403, detail={"errors": {"email": ["Compte desactive"]}})
    await _enforce_device_limit(user, request)
    token, _, session_verifier = await _check_and_create_session(user, request, body.remember)
    await _record_login(user, request)
    return _token_response(user, token, session_verifier)


@router.post("/login")
@limiter.limit("60/minute")
async def mobile_login(body: LoginRequest, request: Request):
    """Candidate login for the mobile app."""
    return await _do_login(body, request, expected_role="candidate")


@router.post("/admin/login")
@limiter.limit("60/minute")
async def mobile_admin_login(body: LoginRequest, request: Request):
    """School-admin login for the mobile app."""
    return await _do_login(body, request, expected_role="admin")


@router.get("/user")
async def mobile_current_user(user: User = Depends(get_current_user_bearer)):
    return {"user": _user_out(user)}


@router.post("/logout")
async def mobile_logout(request: Request, user: User = Depends(get_current_user_bearer)):
    """Delete the active session tied to the presented bearer token."""
    auth = request.headers.get("authorization", "")
    token = auth[7:].strip() if auth.lower().startswith("bearer ") else None
    session_id = None
    if token:
        try:
            payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
            session_id = payload.get("sid")
        except JWTError:
            session_id = None
    if session_id:
        await ActiveSession.find(
            ActiveSession.user_id == user.id,
            ActiveSession.session_token == session_id,
        ).delete()
    else:
        # Fallback: clear all sessions for the user (single-device policy anyway).
        await clear_user_sessions(user.id)
    return {"message": "Logged out"}
