"""Tests for the admin insights aggregations."""

import pytest

from tests.conftest import ADMIN_EMAIL, CANDIDATE_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import QuizSession, ExamSchedule


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


@pytest.mark.asyncio
async def test_insights_shape_and_aggregations(client, seeded_db):
    cand = seeded_db["candidate"]
    school = seeded_db["school"]
    # Two completed quizzes + a passed exam for the candidate.
    await QuizSession(user_id=cand.id, question_category="ch1_signalisation", score=40, total_questions=10, status="completed").insert()
    await QuizSession(user_id=cand.id, question_category="ch5_regles_circulation", score=80, total_questions=10, status="completed").insert()
    await ExamSchedule(user_id=cand.id, auto_school_id=school.id, exam_date="2099-07-01", status="passed").insert()

    headers = await _admin_headers(client)
    res = await client.get("/api/admin/insights", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()

    assert len(body["distribution"]) == 10
    assert sum(b["count"] for b in body["distribution"]) == 2          # two sessions binned
    assert body["kpis"]["completed_quizzes"]["value"] == 2
    assert body["kpis"]["exams_passed"]["value"] == 1
    assert 0 <= body["kpis"]["avg_score"]["value"] <= 1                # normalised 0–1 (here 0.6)
    assert any(c["key"] == "ch1_signalisation" for c in body["chapters"])
    # candidate avg 0.6 → falls in the 50–70 readiness bucket, exam passed
    assert any(b["bucket"] == "50–70" and b["passed"] == 1 for b in body["pass_readiness"])
    assert any(r["name"] == cand.name for r in body["at_risk"])
    assert len(body["throughput"]) == 6


@pytest.mark.asyncio
async def test_insights_requires_admin(client):
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    res = await client.get("/api/admin/insights", headers=_bearer(login["access_token"], login["session_verifier"]))
    assert res.status_code in (401, 403)
