"""Tests for the driving-lesson planning feature: cars CRUD, sessions, overlap,
candidate notification, dashboard nextDrivingSession, and school scoping.

Run on Python 3.12:  pytest  (mongomock — no real DB needed)
"""

import pytest

from tests.conftest import ADMIN_EMAIL, CANDIDATE_EMAIL, PASSWORD, DEVICE_ID
from app.models.models import Notification, AutoSchool, User
from app.deps import hash_password


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    res = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(res["access_token"], res["session_verifier"])


async def _make_car(client, headers, name="Clio"):
    body = {
        "name": name,
        "color": "#2563eb",
        "insurance_date": "2026-12-01",
        "inspection_date": "2026-11-01",
    }
    res = await client.post("/api/admin/cars", json=body, headers=headers)
    assert res.status_code == 200, res.text
    return res.json()


@pytest.mark.asyncio
async def test_car_crud(client):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers, "Symbol")
    assert car["name"] == "Symbol" and car["is_active"] is True

    listed = await client.get("/api/admin/cars", headers=headers)
    assert listed.status_code == 200
    assert any(c["id"] == car["id"] for c in listed.json()["cars"])

    patched = await client.patch(f"/api/admin/cars/{car['id']}", json={"plate": "123 TUN 4567"}, headers=headers)
    assert patched.status_code == 200 and patched.json()["plate"] == "123 TUN 4567"

    deleted = await client.delete(f"/api/admin/cars/{car['id']}", headers=headers)
    assert deleted.status_code == 200 and deleted.json()["status"] == "retired"


@pytest.mark.asyncio
async def test_create_session_notifies_candidate(client, seeded_db):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)
    candidate = seeded_db["candidate"]

    res = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(candidate.id),
        "date": "2099-01-10", "start_min": 8 * 60, "end_min": 9 * 60, "note": "Créneau",
    }, headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["user_name"] == candidate.name and body["start_min"] == 480

    # A driving_session notification was created for the candidate.
    notifs = await Notification.find(
        Notification.user_id == candidate.id, Notification.type == "driving_session"
    ).to_list()
    assert len(notifs) == 1

    # It appears in the day's agenda.
    day = await client.get("/api/admin/driving-sessions?date=2099-01-10", headers=headers)
    assert day.status_code == 200
    assert len(day.json()["sessions"]) == 1
    assert len(day.json()["cars"]) >= 1


@pytest.mark.asyncio
async def test_overlap_rejected(client, seeded_db):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)
    candidate = seeded_db["candidate"]
    base = {"car_id": car["id"], "user_id": str(candidate.id), "date": "2099-02-01"}

    first = await client.post("/api/admin/driving-sessions", json={**base, "start_min": 600, "end_min": 660}, headers=headers)
    assert first.status_code == 200
    # Overlapping window on the same car/date → 409.
    clash = await client.post("/api/admin/driving-sessions", json={**base, "start_min": 630, "end_min": 690}, headers=headers)
    assert clash.status_code == 409
    # Adjacent (no overlap) is fine.
    ok = await client.post("/api/admin/driving-sessions", json={**base, "start_min": 660, "end_min": 720}, headers=headers)
    assert ok.status_code == 200


@pytest.mark.asyncio
async def test_invalid_time_rejected(client, seeded_db):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)
    candidate = seeded_db["candidate"]
    # end before start
    r1 = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(candidate.id), "date": "2099-03-01",
        "start_min": 600, "end_min": 540,
    }, headers=headers)
    assert r1.status_code == 422
    # outside the 08:00–20:00 grid
    r2 = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(candidate.id), "date": "2099-03-01",
        "start_min": 6 * 60, "end_min": 7 * 60,
    }, headers=headers)
    assert r2.status_code == 422


@pytest.mark.asyncio
async def test_dashboard_returns_next_driving_session(client, seeded_db):
    headers_admin = await _admin_headers(client)
    car = await _make_car(client, headers_admin)
    candidate = seeded_db["candidate"]
    await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(candidate.id),
        "date": "2099-05-20", "start_min": 9 * 60, "end_min": 10 * 60,
    }, headers=headers_admin)

    # Candidate logs in and sees the upcoming lesson on their dashboard.
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    cand_headers = _bearer(login["access_token"], login["session_verifier"])
    dash = await client.get("/api/candidate/dashboard", headers=cand_headers)
    assert dash.status_code == 200, dash.text
    nds = dash.json()["nextDrivingSession"]
    assert nds and nds["date"] == "2099-05-20" and nds["car_name"] == car["name"]


@pytest.mark.asyncio
async def test_cross_school_candidate_rejected(client, seeded_db):
    """A session can't be booked for a candidate from another school."""
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)

    other_school = AutoSchool(name="Other", max_candidates=10, is_active=True)
    await other_school.insert()
    outsider = User(
        name="Outsider", email="outsider@test.tn", password_hash=hash_password(PASSWORD),
        role="candidate", status="active", auto_school_id=other_school.id,
    )
    await outsider.insert()

    res = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(outsider.id),
        "date": "2099-06-01", "start_min": 600, "end_min": 660,
    }, headers=headers)
    assert res.status_code == 404


@pytest.mark.asyncio
async def test_candidate_cannot_access_planning(client):
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    headers = _bearer(login["access_token"], login["session_verifier"])
    res = await client.get("/api/admin/driving-sessions?date=2099-01-01", headers=headers)
    assert res.status_code in (401, 403)


@pytest.mark.asyncio
async def test_planning_rejects_non_conduite_candidate(client, seeded_db):
    from app.deps import hash_password
    from app.models.models import User

    headers = await _admin_headers(client)
    school = seeded_db["school"]
    car = await _make_car(client, headers)
    code_cand = await User(
        name="Code Cand", email="codec@test.tn", password_hash=hash_password(PASSWORD),
        role="candidate", status="active", auto_school_id=school.id, account_type="code",
    ).insert()

    res = await client.post("/api/admin/driving-sessions", json={
        "car_id": car["id"], "user_id": str(code_cand.id), "date": "2026-06-10",
        "start_min": 480, "end_min": 540,
    }, headers=headers)
    assert res.status_code == 422, res.text
    assert "candidate_not_conduite" in res.text


@pytest.mark.asyncio
async def test_planning_week_view_returns_7_days(client, seeded_db):
    headers = await _admin_headers(client)
    car = await _make_car(client, headers)
    candidate = seeded_db["candidate"]  # conduite

    for d, start in [("2026-06-08", 480), ("2026-06-10", 600)]:
        r = await client.post("/api/admin/driving-sessions", json={
            "car_id": car["id"], "user_id": str(candidate.id), "date": d,
            "start_min": start, "end_min": start + 60,
        }, headers=headers)
        assert r.status_code == 200, r.text

    # 2026-06-09 is a Tuesday -> week is Mon 06-08 .. Sun 06-14
    res = await client.get("/api/admin/driving-sessions?date=2026-06-09&view=week", headers=headers)
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["view"] == "week"
    assert len(body["days"]) == 7
    assert body["range"] == {"start": "2026-06-08", "end": "2026-06-14"}
    assert len(body["sessions"]) == 2
    assert all("user_name" in s for s in body["sessions"])
