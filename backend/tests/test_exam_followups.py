"""Admin exam follow-up nudge: GET /admin/exams/followups filtering."""

from datetime import datetime, timezone, timedelta

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.deps import hash_password
from app.models.models import ExamSchedule, User


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _cand(seeded_db, email, account_type="code"):
    c = User(name=f"C {email}", email=email, password_hash=hash_password(PASSWORD),
             role="candidate", status="active", auto_school_id=seeded_db["school"].id, account_type=account_type)
    await c.insert()
    return c


async def _exam(seeded_db, cand, days_ago, status="scheduled"):
    d = (datetime.now(timezone.utc) - timedelta(days=days_ago)).strftime("%Y-%m-%d")
    await ExamSchedule(user_id=cand.id, auto_school_id=seeded_db["school"].id, exam_date=d, status=status).insert()


async def _ids(client, headers):
    res = await client.get("/api/admin/exams/followups", headers=headers)
    assert res.status_code == 200, res.text
    return [f["candidate_id"] for f in res.json()["followups"]]


@pytest.mark.asyncio
async def test_followup_appears_for_overdue_code_candidate(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _cand(seeded_db, "overdue@test.tn")
    await _exam(seeded_db, cand, days_ago=2)
    assert str(cand.id) in await _ids(client, headers)


@pytest.mark.asyncio
async def test_followup_excludes_recent_exam(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _cand(seeded_db, "today@test.tn")
    await _exam(seeded_db, cand, days_ago=0)
    assert str(cand.id) not in await _ids(client, headers)


@pytest.mark.asyncio
async def test_followup_excludes_conduite_candidate(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _cand(seeded_db, "already@test.tn", account_type="conduite")
    await _exam(seeded_db, cand, days_ago=3)
    assert str(cand.id) not in await _ids(client, headers)


@pytest.mark.asyncio
async def test_followup_excludes_resolved_exam(client, seeded_db):
    headers = await _admin_headers(client)
    cand = await _cand(seeded_db, "passed@test.tn")
    await _exam(seeded_db, cand, days_ago=3, status="passed")
    assert str(cand.id) not in await _ids(client, headers)
