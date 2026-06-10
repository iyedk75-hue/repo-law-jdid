"""Phase 2: school-admin type-change request -> super-admin approve/reject."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Notification, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _super_headers(client, seeded_db):
    """Mint a bearer for the seeded super admin (no mobile super-admin login exists)."""
    import secrets
    from app.deps import create_access_token, hash_session_verifier
    from app.models.models import ActiveSession

    sa = seeded_db["super_admin"]
    token, session_id, expires_at = create_access_token(sa.id)
    verifier = secrets.token_urlsafe(32)
    await ActiveSession(
        user_id=sa.id, session_token=session_id,
        session_verifier_hash=hash_session_verifier(verifier),
        device_type="PC", device_id=DEVICE_ID, expires_at=expires_at,
    ).insert()
    return _bearer(token, verifier)


@pytest.mark.asyncio
async def test_school_admin_type_edit_creates_pending_request(client, seeded_db):
    headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]  # account_type == "conduite"
    super_admin = seeded_db["super_admin"]

    res = await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=headers)
    assert res.status_code == 200, res.text
    assert res.json().get("pending_account_type") == "code"

    fresh = await User.get(candidate.id)
    assert fresh.account_type == "conduite"        # unchanged
    assert fresh.pending_account_type == "code"     # request recorded

    notif = await Notification.find_one(
        Notification.user_id == super_admin.id,
        Notification.action_type == "account_type_request",
    )
    assert notif is not None and notif.status == "pending"
    assert str(notif.ref_id) == str(candidate.id)
    assert notif.meta["requested_type"] == "code"


@pytest.mark.asyncio
async def test_super_admin_lists_and_approves_request(client, seeded_db):
    admin_headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]
    await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=admin_headers)

    sh = await _super_headers(client, seeded_db)
    listed = await client.get("/api/super-admin/notifications", headers=sh)
    assert listed.status_code == 200, listed.text
    req = next(n for n in listed.json()["notifications"]["data"] if n["action_type"] == "account_type_request")
    assert req["status"] == "pending"

    approved = await client.post(f"/api/super-admin/notifications/{req['id']}/approve", headers=sh)
    assert approved.status_code == 200, approved.text

    fresh = await User.get(candidate.id)
    assert fresh.account_type == "code"            # applied
    assert fresh.pending_account_type is None       # cleared


@pytest.mark.asyncio
async def test_super_admin_rejects_request(client, seeded_db):
    admin_headers = await _admin_headers(client)
    candidate = seeded_db["candidate"]
    await client.patch(f"/api/admin/candidates/{candidate.id}", data={"account_type": "code"}, headers=admin_headers)

    sh = await _super_headers(client, seeded_db)
    req = next(n for n in (await client.get("/api/super-admin/notifications", headers=sh)).json()["notifications"]["data"]
               if n["action_type"] == "account_type_request")
    rejected = await client.post(f"/api/super-admin/notifications/{req['id']}/reject", headers=sh)
    assert rejected.status_code == 200, rejected.text

    fresh = await User.get(candidate.id)
    assert fresh.account_type == "conduite"        # unchanged
    assert fresh.pending_account_type is None       # cleared


@pytest.mark.asyncio
async def test_notifications_require_super_admin(client, seeded_db):
    admin_headers = await _admin_headers(client)
    res = await client.get("/api/super-admin/notifications", headers=admin_headers)
    assert res.status_code in (401, 403)
