"""Super-admin creating a candidate notifies that school's admin (candidate_added)."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Notification, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _super_headers(client):
    """Cookie-based super-admin session that satisfies the write step-up."""
    dev = {"X-Device-Id": DEVICE_ID}
    await client.post("/api/super-admin/login",
                      json={"email": "super@test.tn", "password": PASSWORD, "remember": True}, headers=dev)
    hdr = {**dev, "X-CSRF-Token": client.cookies.get("csrf_token")}
    await client.post("/api/confirm-password", json={"password": PASSWORD}, headers=hdr)
    return hdr


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


@pytest.mark.asyncio
async def test_super_admin_create_notifies_school_admin(client, seeded_db):
    headers = await _super_headers(client)
    res = await client.post("/api/super-admin/candidates", headers=headers, data={
        "name": "Nouveau Candidat", "email": "newcand@test.tn", "phone": "21999999",
        "password": PASSWORD, "password_confirmation": PASSWORD,
        "auto_school_id": str(seeded_db["school"].id), "account_type": "code",
    })
    assert res.status_code in (200, 201), res.text
    admin = seeded_db["admin"]
    notif = await Notification.find_one(Notification.user_id == admin.id, Notification.type == "candidate_added")
    assert notif is not None
    assert notif.meta.get("candidate_name") == "Nouveau Candidat"


@pytest.mark.asyncio
async def test_school_admin_create_does_not_notify_self(client, seeded_db):
    headers = await _admin_headers(client)
    res = await client.post("/api/admin/candidates", headers=headers, data={
        "name": "Self Candidat", "email": "selfcand@test.tn", "phone": "21888888",
        "password": PASSWORD, "password_confirmation": PASSWORD,
        "auto_school_id": str(seeded_db["school"].id), "account_type": "code",
    })
    assert res.status_code in (200, 201), res.text
    admin = seeded_db["admin"]
    count = await Notification.find(Notification.user_id == admin.id, Notification.type == "candidate_added").count()
    assert count == 0
