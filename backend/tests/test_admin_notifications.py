"""School-admin notification feed: GET /admin/notifications ensure-pass + read flow."""

from datetime import datetime, timezone, timedelta

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.deps import hash_password
from app.models.models import (
    ExamSchedule, User, DrivingSession, QuizSession, Question, Notification,
)


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


async def _cand(seeded_db, email, account_type="code"):
    c = User(name=f"C {email}", email=email, password_hash=hash_password(PASSWORD),
             role="candidate", status="active", auto_school_id=seeded_db["school"].id,
             account_type=account_type)
    await c.insert()
    return c


def _day(offset):
    return (datetime.now(timezone.utc) + timedelta(days=offset)).strftime("%Y-%m-%d")


async def _types(client, headers):
    res = await client.get("/api/admin/notifications", headers=headers)
    assert res.status_code == 200, res.text
    return [n["type"] for n in res.json()["notifications"]["data"]]


@pytest.mark.asyncio
async def test_exam_upcoming_fires_today_and_tomorrow(client, seeded_db):
    headers = await _admin_headers(client)
    c1 = await _cand(seeded_db, "today@test.tn")
    c2 = await _cand(seeded_db, "tomorrow@test.tn")
    await ExamSchedule(user_id=c1.id, auto_school_id=seeded_db["school"].id, exam_date=_day(0), status="scheduled").insert()
    await ExamSchedule(user_id=c2.id, auto_school_id=seeded_db["school"].id, exam_date=_day(1), status="scheduled").insert()
    assert (await _types(client, headers)).count("exam_upcoming") == 2


@pytest.mark.asyncio
async def test_exam_upcoming_excludes_later_dates(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "later@test.tn")
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(5), status="scheduled").insert()
    assert "exam_upcoming" not in await _types(client, headers)


@pytest.mark.asyncio
async def test_ensure_pass_is_idempotent(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "dup@test.tn")
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(1), status="scheduled").insert()
    await _types(client, headers)
    await _types(client, headers)  # second pass must not duplicate
    count = await Notification.find(
        Notification.user_id == seeded_db["admin"].id, Notification.type == "exam_upcoming"
    ).count()
    assert count == 1
