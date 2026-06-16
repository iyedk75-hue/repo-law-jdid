"""POST /admin/exams/{exam_id}/followup — auto-promote on pass, deactivate on fail."""

from datetime import datetime, timezone, timedelta

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.deps import hash_password
from app.models.models import ExamSchedule, User, AutoSchool, ActiveSession, Notification


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _code_candidate(seeded_db, email):
    c = User(name=f"C {email}", email=email, password_hash=hash_password(PASSWORD),
             role="candidate", status="active", auto_school_id=seeded_db["school"].id,
             account_type="code")
    await c.insert()
    return c


async def _exam(seeded_db, cand, status="scheduled", days_ago=2):
    d = (datetime.now(timezone.utc) - timedelta(days=days_ago)).strftime("%Y-%m-%d")
    e = ExamSchedule(user_id=cand.id, auto_school_id=seeded_db["school"].id, exam_date=d, status=status)
    await e.insert()
    return e


@pytest.mark.asyncio
async def test_passed_promotes_to_conduite_and_notifies(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "pass@test.tn")
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 200, res.text
    cand = await User.get(cand.id)
    exam = await ExamSchedule.get(exam.id)
    assert cand.account_type == "conduite"
    assert cand.status == "active"
    assert exam.status == "passed"
    note = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.type == "account_type_changed",
    )
    assert note is not None


@pytest.mark.asyncio
async def test_failed_deactivates_keeps_quota_and_notifies(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    quota_before = school.max_candidates
    cand = await _code_candidate(seeded_db, "fail@test.tn")
    await ActiveSession(user_id=cand.id, session_token="x", session_verifier_hash="y",
                        device_type="PC", device_id="DEV-X",
                        expires_at=datetime.now(timezone.utc) + timedelta(days=1)).insert()
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "failed"})
    assert res.status_code == 200, res.text
    cand = await User.get(cand.id)
    exam = await ExamSchedule.get(exam.id)
    school = await AutoSchool.get(school.id)
    assert cand.status == "inactive"
    assert cand.account_type == "code"
    assert exam.status == "failed"
    assert school.max_candidates == quota_before
    assert await ActiveSession.find(ActiveSession.user_id == cand.id).count() == 0
    note = await Notification.find_one(
        Notification.user_id == seeded_db["super_admin"].id,
        Notification.type == "candidate_deactivated",
    )
    assert note is not None


@pytest.mark.asyncio
async def test_already_resolved_returns_409(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "done@test.tn")
    exam = await _exam(seeded_db, cand, status="passed")
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 409, res.text


@pytest.mark.asyncio
async def test_non_code_candidate_returns_409(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "already@test.tn")
    cand.account_type = "conduite"
    await cand.save()
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 409, res.text


@pytest.mark.asyncio
async def test_invalid_result_returns_422(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _code_candidate(seeded_db, "bad@test.tn")
    exam = await _exam(seeded_db, cand)
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "maybe"})
    assert res.status_code == 422, res.text


@pytest.mark.asyncio
async def test_other_school_exam_returns_404(client, seeded_db):
    headers = await _admin_headers(client)
    other = AutoSchool(name="Other", city="Sfax", max_candidates=10, is_active=True)
    await other.insert()
    cand = User(name="Other Cand", email="oc@test.tn", password_hash=hash_password(PASSWORD),
                role="candidate", status="active", auto_school_id=other.id, account_type="code")
    await cand.insert()
    exam = ExamSchedule(user_id=cand.id, auto_school_id=other.id,
                        exam_date=(datetime.now(timezone.utc) - timedelta(days=2)).strftime("%Y-%m-%d"),
                        status="scheduled")
    await exam.insert()
    res = await client.post(f"/api/admin/exams/{exam.id}/followup", headers=headers, json={"result": "passed"})
    assert res.status_code == 404, res.text
