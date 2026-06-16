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


# --- Task 3: exam_result_due ---

@pytest.mark.asyncio
async def test_exam_result_due_for_overdue_code_candidate(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "overdue@test.tn", account_type="code")
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(-2), status="scheduled").insert()
    assert "exam_result_due" in await _types(client, headers)


@pytest.mark.asyncio
async def test_exam_result_due_excludes_conduite(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "overdue2@test.tn", account_type="conduite")
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(-2), status="scheduled").insert()
    assert "exam_result_due" not in await _types(client, headers)


# --- Task 4: driving_session_today ---

@pytest.mark.asyncio
async def test_driving_session_today_fires(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "drive@test.tn", account_type="conduite")
    await DrivingSession(
        auto_school_id=seeded_db["school"].id, car_id=seeded_db["school"].id, user_id=c.id,
        date=_day(0), start_min=480, end_min=540, status="scheduled",
    ).insert()
    assert "driving_session_today" in await _types(client, headers)


@pytest.mark.asyncio
async def test_driving_session_other_day_excluded(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "drive2@test.tn", account_type="conduite")
    await DrivingSession(
        auto_school_id=seeded_db["school"].id, car_id=seeded_db["school"].id, user_id=c.id,
        date=_day(2), start_min=480, end_min=540, status="scheduled",
    ).insert()
    assert "driving_session_today" not in await _types(client, headers)


# --- Task 5: candidate_ready ---

@pytest.mark.asyncio
async def test_candidate_ready_when_all_chapters_done(client, seeded_db):
    headers = await _admin_headers(client)
    await Question(auto_school_id=seeded_db["school"].id, category="signalisation", question_text="q1", correct_answer="a").insert()
    await Question(auto_school_id=seeded_db["school"].id, category="priorite", question_text="q2", correct_answer="a").insert()
    c = await _cand(seeded_db, "ready@test.tn", account_type="code")
    for cat in ("signalisation", "priorite"):
        await QuizSession(user_id=c.id, question_category=cat, status="completed", score=80, total_questions=10).insert()
    assert "candidate_ready" in await _types(client, headers)


@pytest.mark.asyncio
async def test_candidate_not_ready_missing_chapter(client, seeded_db):
    headers = await _admin_headers(client)
    await Question(auto_school_id=seeded_db["school"].id, category="signalisation", question_text="q1", correct_answer="a").insert()
    await Question(auto_school_id=seeded_db["school"].id, category="priorite", question_text="q2", correct_answer="a").insert()
    c = await _cand(seeded_db, "notready@test.tn", account_type="code")
    await QuizSession(user_id=c.id, question_category="signalisation", status="completed", score=80, total_questions=10).insert()
    assert "candidate_ready" not in await _types(client, headers)


@pytest.mark.asyncio
async def test_candidate_ready_excluded_when_exam_scheduled(client, seeded_db):
    headers = await _admin_headers(client)
    await Question(auto_school_id=seeded_db["school"].id, category="signalisation", question_text="q1", correct_answer="a").insert()
    c = await _cand(seeded_db, "ready-but-booked@test.tn", account_type="code")
    await QuizSession(user_id=c.id, question_category="signalisation", status="completed", score=80, total_questions=10).insert()
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(3), status="scheduled").insert()
    assert "candidate_ready" not in await _types(client, headers)


@pytest.mark.asyncio
async def test_mark_read_and_read_all(client, seeded_db):
    headers = await _admin_headers(client)
    c = await _cand(seeded_db, "readflow@test.tn")
    await ExamSchedule(user_id=c.id, auto_school_id=seeded_db["school"].id, exam_date=_day(1), status="scheduled").insert()
    # First GET materialises + returns unreadCount >= 1
    first = (await client.get("/api/admin/notifications", headers=headers)).json()
    assert first["unreadCount"] >= 1
    nid = first["notifications"]["data"][0]["id"]
    # Mark one read
    r = await client.patch(f"/api/admin/notifications/{nid}/read", headers=headers)
    assert r.status_code == 200
    # read-all clears the rest
    r2 = await client.post("/api/admin/notifications/read-all", headers=headers)
    assert r2.status_code == 200
    after = (await client.get("/api/admin/notifications", headers=headers)).json()
    assert after["unreadCount"] == 0
