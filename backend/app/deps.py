import hashlib
import hmac
import uuid
from passlib.context import CryptContext
from jose import JWTError, jwt
from datetime import datetime, timedelta, timezone
from fastapi import Depends, HTTPException, Request
from beanie import PydanticObjectId
from app.config import get_settings
from app.models.models import User, ActiveSession

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")
settings = get_settings()

TOKEN_COOKIE = "access_token"
ADMIN_TOKEN_COOKIE = "admin_access_token"
SUPER_ADMIN_TOKEN_COOKIE = "super_admin_access_token"


def normalize_device_id(device_id: str | None) -> str | None:
    if not device_id:
        return None
    normalized = device_id.strip().upper()
    return normalized or None


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(plain: str, hashed: str) -> bool:
    return pwd_context.verify(plain, hashed)


def hash_session_verifier(verifier: str) -> str:
    return hashlib.sha256(verifier.encode("utf-8")).hexdigest()


def create_access_token(user_id, remember: bool = False) -> tuple[str, str, datetime]:
    session_id = str(uuid.uuid4())
    expire_minutes = settings.ACCESS_TOKEN_EXPIRE_MINUTES
    if remember:
        expire_minutes = 60 * 24 * 30  # 30 days
    expire = datetime.now(timezone.utc) + timedelta(minutes=expire_minutes)
    token = jwt.encode(
        {"sub": str(user_id), "exp": expire, "sid": session_id},
        settings.SECRET_KEY,
        algorithm=settings.ALGORITHM,
    )
    return token, session_id, expire


def decode_token(token: str) -> str | None:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        return payload.get("sub")
    except JWTError:
        return None


async def _user_from_token(token: str, request: Request | None = None, verifier: str | None = None) -> User:
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
    except JWTError:
        raise HTTPException(status_code=401, detail="Invalid token")
    user_id = payload.get("sub")
    session_id = payload.get("sid")
    if not user_id:
        raise HTTPException(status_code=401, detail="Invalid token")
    user = await User.get(PydanticObjectId(user_id))
    if user is None:
        raise HTTPException(status_code=401, detail="User not found")
    if user.status != "active":
        raise HTTPException(status_code=401, detail="Compte desactive")
    # Single-device check: verify session is still active
    if session_id:
        active = await ActiveSession.find_one(
            ActiveSession.user_id == user.id,
            ActiveSession.session_token == session_id,
        )
        if not active:
            raise HTTPException(
                status_code=401,
                detail="Session expirée — vous êtes connecté sur un autre appareil",
            )
        # Clean up expired sessions
        exp = active.expires_at.replace(tzinfo=timezone.utc) if active.expires_at.tzinfo is None else active.expires_at
        if exp < datetime.now(timezone.utc):
            await active.delete()
            raise HTTPException(status_code=401, detail="Session expirée")
        verifier_cookie = verifier or (request.cookies.get(settings.SESSION_VERIFIER_COOKIE_NAME) if request else None)
        verifier_hash = active.session_verifier_hash
        if not verifier_cookie or not verifier_hash:
            await active.delete()
            raise HTTPException(status_code=401, detail="Session invalide")
        if not hmac.compare_digest(hash_session_verifier(verifier_cookie), verifier_hash):
            await active.delete()
            raise HTTPException(status_code=401, detail="Session invalide")
        if active.device_id:
            current_device_id = normalize_device_id(request.headers.get("x-device-id") if request else None)
            if current_device_id != active.device_id:
                raise HTTPException(status_code=401, detail="Session invalide sur cet appareil")
    return user


def _bearer_token(request: Request | None) -> str | None:
    """Extract a bearer token from the Authorization header (mobile clients)."""
    if request is None:
        return None
    auth = request.headers.get("authorization", "")
    if auth.lower().startswith("bearer "):
        token = auth[7:].strip()
        return token or None
    return None


async def _user_from_bearer(request: Request) -> User:
    """Resolve a user from a mobile bearer token.

    Mobile apps cannot use HTTP-only cookies, so they send the JWT in the
    Authorization header and the session verifier in the X-Session-Verifier
    header. The single-device / device-id checks in _user_from_token are reused
    unchanged (device id already comes from the X-Device-Id header).
    """
    bearer = _bearer_token(request)
    if not bearer:
        raise HTTPException(status_code=401, detail="Not authenticated")
    return await _user_from_token(bearer, request, verifier=request.headers.get("x-session-verifier"))


async def _user_from_cookie(request: Request, cookie_name: str) -> User:
    token = request.cookies.get(cookie_name)
    if token:
        return await _user_from_token(token, request)
    # Mobile bearer fallback. Role isolation is still enforced by the downstream
    # require_candidate / require_school_admin guards on each route.
    if _bearer_token(request):
        return await _user_from_bearer(request)
    raise HTTPException(status_code=401, detail="Not authenticated")


async def get_current_user(request: Request) -> User:
    for cookie_name in (SUPER_ADMIN_TOKEN_COOKIE, ADMIN_TOKEN_COOKIE, TOKEN_COOKIE):
        token = request.cookies.get(cookie_name)
        if token:
            return await _user_from_token(token, request)
    if _bearer_token(request):
        return await _user_from_bearer(request)
    raise HTTPException(status_code=401, detail="Not authenticated")


async def get_current_user_bearer(request: Request) -> User:
    """Strict bearer auth – used by the mobile auth router (logout / user)."""
    return await _user_from_bearer(request)


async def get_current_candidate_user(request: Request) -> User:
    return await _user_from_cookie(request, TOKEN_COOKIE)


async def get_current_admin_user(request: Request) -> User:
    return await _user_from_cookie(request, ADMIN_TOKEN_COOKIE)


async def get_current_super_admin_user(request: Request) -> User:
    return await _user_from_cookie(request, SUPER_ADMIN_TOKEN_COOKIE)


async def get_current_admin_or_super_user(request: Request) -> User:
    token = request.cookies.get(ADMIN_TOKEN_COOKIE) or request.cookies.get(SUPER_ADMIN_TOKEN_COOKIE)
    if token:
        return await _user_from_token(token, request)
    if _bearer_token(request):
        return await _user_from_bearer(request)
    raise HTTPException(status_code=401, detail="Not authenticated")


async def require_admin(user: User = Depends(get_current_admin_or_super_user)) -> User:
    if user.role not in ("admin", "super_admin"):
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


async def require_school_admin(user: User = Depends(get_current_admin_user)) -> User:
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="School admin access required")
    return user


async def require_super_admin(user: User = Depends(get_current_super_admin_user)) -> User:
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Super admin access required")
    return user


async def require_candidate(user: User = Depends(get_current_candidate_user)) -> User:
    if user.role != "candidate":
        raise HTTPException(status_code=403, detail="Candidate access required")
    return user

def is_eligible_for_driving(user: User) -> bool:
    """Whether a candidate is in the driving phase (sessions agenda, notifications).

    Granted once the super admin approved the account-type change to "conduite".
    """
    return user.role == "candidate" and getattr(user, "account_type", "code") == "conduite"


def ensure_code_phase(user: User):
    """Learning (quiz / courses / history) is reserved for the code phase —
    blocked once the candidate moved to "conduite"."""
    if is_eligible_for_driving(user):
        raise HTTPException(status_code=403, detail="conduite_phase")


async def clear_user_sessions(user_id: PydanticObjectId):
    await ActiveSession.find(ActiveSession.user_id == user_id).delete()


async def clear_sessions_for_user_ids(user_ids: list[PydanticObjectId]):
    if not user_ids:
        return
    await ActiveSession.find({"user_id": {"$in": user_ids}}).delete()

