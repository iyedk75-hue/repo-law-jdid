"""Direct candidate type change (no approval): direction guard, soft gate, inform."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.deps import hash_password
from app.models.models import ExamSchedule, Notification, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _super_web_headers(client):
    """Cookie-based super-admin session with a recent password confirmation, which
    satisfies the /api/super-admin write step-up. Returns headers for write calls."""
    dev = {"X-Device-Id": DEVICE_ID}
    await client.post("/api/super-admin/login",
                      json={"email": "super@test.tn", "password": PASSWORD, "remember": True}, headers=dev)
    hdr = {**dev, "X-CSRF-Token": client.cookies.get("csrf_token")}
    await client.post("/api/confirm-password", json={"password": PASSWORD}, headers=hdr)
    return hdr


async def _make_code_candidate(seeded_db, email):
    c = User(name="Code Cand", email=email, password_hash=hash_password(PASSWORD),
             role="candidate", status="active",
             auto_school_id=seeded_db["school"].id, account_type="code")
    await c.insert()
    return c


async def _pass_exam(seeded_db, candidate, date="2099-01-01"):
    await ExamSchedule(user_id=candidate.id, auto_school_id=seeded_db["school"].id,
                       exam_date=date, status="passed").insert()


@pytest.mark.asyncio
async def test_admin_code_to_conduite_with_passed_exam(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _make_code_candidate(seeded_db, "withexam@test.tn")
    await _pass_exam(seeded_db, cand)

    res = await client.patch(f"/api/admin/candidates/{cand.id}", data={"account_type": "conduite"}, headers=headers)
    assert res.status_code == 200, res.text
    assert (await User.get(cand.id)).account_type == "conduite"   # applied directly

    notif = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.action_type == "account_type_changed",
    )
    assert notif is not None and notif.status == "info"
    assert str(notif.ref_id) == str(cand.id)
    assert notif.meta["from"] == "code" and notif.meta["to"] == "conduite"
    assert notif.meta["override"] is False
    assert notif.meta["by_role"] == "admin"


@pytest.mark.asyncio
async def test_admin_code_to_conduite_without_passed_exam_flags_override(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _make_code_candidate(seeded_db, "noexam@test.tn")

    res = await client.patch(f"/api/admin/candidates/{cand.id}", data={"account_type": "conduite"}, headers=headers)
    assert res.status_code == 200, res.text
    assert (await User.get(cand.id)).account_type == "conduite"   # still applied (soft gate)

    notif = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.action_type == "account_type_changed",
    )
    assert notif is not None and notif.meta["override"] is True


@pytest.mark.asyncio
async def test_admin_cannot_revert_conduite_to_code(client, seeded_db):
    headers = await _admin_headers(client)
    cand = seeded_db["candidate"]  # seeded as conduite
    res = await client.patch(f"/api/admin/candidates/{cand.id}", data={"account_type": "code"}, headers=headers)
    assert res.status_code == 403, res.text
    assert (await User.get(cand.id)).account_type == "conduite"   # unchanged


@pytest.mark.asyncio
async def test_super_admin_can_revert_conduite_to_code(client, seeded_db):
    hdr = await _super_web_headers(client)
    cand = seeded_db["candidate"]  # conduite
    res = await client.patch(f"/api/super-admin/candidates/{cand.id}", data={"account_type": "code"}, headers=hdr)
    assert res.status_code == 200, res.text
    assert (await User.get(cand.id)).account_type == "code"   # reverted


@pytest.mark.asyncio
async def test_edit_form_reports_passed_exam(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _make_code_candidate(seeded_db, "editform@test.tn")
    r1 = await client.get(f"/api/admin/candidates/{cand.id}/edit", headers=headers)
    assert r1.json()["candidate"]["has_passed_exam"] is False
    await _pass_exam(seeded_db, cand, "2099-02-02")
    r2 = await client.get(f"/api/admin/candidates/{cand.id}/edit", headers=headers)
    assert r2.json()["candidate"]["has_passed_exam"] is True


@pytest.mark.asyncio
async def test_notifications_require_super_admin(client, seeded_db):
    admin_headers = await _admin_headers(client)
    res = await client.get("/api/super-admin/notifications", headers=admin_headers)
    assert res.status_code in (401, 403)
