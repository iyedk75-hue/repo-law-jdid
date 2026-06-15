"""Phase isolation / tamper-resistance for the conduite vs code split.

The frontend only DIMS sidebar links; real enforcement is server-side and keyed
off the DB `account_type` (which the candidate can never change). These tests
prove a conduite candidate cannot reach learning endpoints and a code candidate
cannot reach the driving agenda — regardless of what the client claims.
"""

import pytest

from tests.conftest import CANDIDATE_EMAIL, ADMIN_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import User, AutoSchool
from app.deps import hash_password


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _candidate_headers(client):
    res = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    return _bearer(res["access_token"], res["session_verifier"])


async def _set_type(seeded_db, value):
    cand = seeded_db["candidate"]
    cand.account_type = value
    await cand.save()


LEARNING_GET = ["/api/candidate/quiz", "/api/candidate/quiz/history", "/api/candidate/courses"]


@pytest.mark.asyncio
async def test_conduite_candidate_blocked_from_learning(client, seeded_db):
    """Seeded candidate is conduite → every learning endpoint must 403."""
    headers = await _candidate_headers(client)

    for url in LEARNING_GET:
        res = await client.get(url, headers=headers)
        assert res.status_code == 403, f"{url} -> {res.status_code} {res.text}"
        assert res.json()["detail"] == "conduite_phase"

    # Quiz mutations are blocked too (not just reads).
    start = await client.post("/api/candidate/quiz/start", json={"chapter": "ch3_croisement_depassement"}, headers=headers)
    assert start.status_code == 403 and start.json()["detail"] == "conduite_phase"
    submit = await client.post("/api/candidate/quiz/submit", json={"question_id": "x", "selected_option": "a"}, headers=headers)
    assert submit.status_code == 403 and submit.json()["detail"] == "conduite_phase"

    # But the driving agenda IS available for conduite.
    drv = await client.get("/api/candidate/driving-sessions", headers=headers)
    assert drv.status_code == 200, drv.text


@pytest.mark.asyncio
async def test_code_candidate_blocked_from_driving(client, seeded_db):
    """Flip to code → learning opens up, driving agenda is blocked."""
    await _set_type(seeded_db, "code")
    headers = await _candidate_headers(client)

    drv = await client.get("/api/candidate/driving-sessions", headers=headers)
    assert drv.status_code == 403 and drv.json()["detail"] == "driving_not_available"

    quiz = await client.get("/api/candidate/quiz", headers=headers)
    assert quiz.status_code == 200, quiz.text


@pytest.mark.asyncio
async def test_candidate_cannot_self_change_account_type(client, seeded_db):
    """A crafted profile update with account_type must be ignored (still conduite)."""
    headers = await _candidate_headers(client)

    # Multipart form with extra, undeclared fields the candidate might inject.
    res = await client.patch(
        "/api/profile",
        data={"name": "Hacker", "account_type": "code", "role": "admin", "status": "active"},
        headers=headers,
    )
    assert res.status_code == 200, res.text

    fresh = await User.find_one(User.email == CANDIDATE_EMAIL)
    assert fresh.account_type == "conduite"  # unchanged
    assert fresh.role == "candidate"
    assert fresh.status == "active"
    # Still blocked from learning after the attempt.
    quiz = await client.get("/api/candidate/quiz", headers=headers)
    assert quiz.status_code == 403 and quiz.json()["detail"] == "conduite_phase"


@pytest.mark.asyncio
async def test_candidate_cannot_use_admin_routes(client, seeded_db):
    """A candidate token can never hit admin candidate-management routes."""
    headers = await _candidate_headers(client)
    cand_id = str(seeded_db["candidate"].id)
    res = await client.patch(f"/api/admin/candidates/{cand_id}", data={"account_type": "code"}, headers=headers)
    assert res.status_code in (401, 403), res.text
    # account_type stays conduite
    fresh = await User.find_one(User.email == CANDIDATE_EMAIL)
    assert fresh.account_type == "conduite"


async def _admin_headers(client):
    res = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(res["access_token"], res["session_verifier"])


@pytest.mark.asyncio
async def test_candidate_detail_blocks_cross_school(client, seeded_db):
    """The profile preview (GET /candidates/:id) must 404 for a candidate of
    another school — a school admin can't read outside their own scope."""
    headers = await _admin_headers(client)

    other = AutoSchool(name="Other School", max_candidates=10, is_active=True)
    await other.insert()
    outsider = User(
        name="Outsider", email="outsider2@test.tn", password_hash=hash_password(PASSWORD),
        role="candidate", status="active", auto_school_id=other.id, account_type="code",
    )
    await outsider.insert()

    # Own candidate is readable…
    own = await client.get(f"/api/admin/candidates/{seeded_db['candidate'].id}", headers=headers)
    assert own.status_code == 200, own.text
    # …another school's candidate is not.
    res = await client.get(f"/api/admin/candidates/{outsider.id}", headers=headers)
    assert res.status_code == 404, res.text


@pytest.mark.asyncio
async def test_candidate_detail_requires_admin(client, seeded_db):
    """A candidate token can't read arbitrary candidate profiles."""
    headers = await _candidate_headers(client)
    res = await client.get(f"/api/admin/candidates/{seeded_db['candidate'].id}", headers=headers)
    assert res.status_code in (401, 403), res.text
