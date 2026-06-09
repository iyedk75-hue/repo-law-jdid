"""Candidate account_type: create defaults + super-admin-only rule, list filter."""

import pytest

from tests.conftest import ADMIN_EMAIL, PASSWORD, DEVICE_ID


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


async def _admin_headers(client):
    r = (await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})).json()
    return _bearer(r["access_token"], r["session_verifier"])


@pytest.mark.asyncio
async def test_create_candidate_defaults_to_code(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    res = await client.post("/api/admin/candidates", data={
        "name": "Nouveau Un", "email": "new1@test.tn", "auto_school_id": str(school.id),
        "password": "Passw0rd!", "password_confirmation": "Passw0rd!",
    }, headers=headers)
    assert res.status_code == 200, res.text
    assert res.json()["account_type"] == "code"


@pytest.mark.asyncio
async def test_school_admin_cannot_set_conduite_on_create(client, seeded_db):
    headers = await _admin_headers(client)
    school = seeded_db["school"]
    res = await client.post("/api/admin/candidates", data={
        "name": "Nouveau Deux", "email": "new2@test.tn", "auto_school_id": str(school.id),
        "password": "Passw0rd!", "password_confirmation": "Passw0rd!",
        "account_type": "conduite",
    }, headers=headers)
    assert res.status_code == 403, res.text


@pytest.mark.asyncio
async def test_candidates_filter_by_account_type(client, seeded_db):
    from app.deps import hash_password
    from app.models.models import User

    school = seeded_db["school"]
    await User(name="Conduite One", email="c1@test.tn", password_hash=hash_password(PASSWORD),
               role="candidate", status="active", auto_school_id=school.id, account_type="conduite").insert()
    await User(name="Code One", email="cc1@test.tn", password_hash=hash_password(PASSWORD),
               role="candidate", status="active", auto_school_id=school.id, account_type="code").insert()

    headers = await _admin_headers(client)
    res = await client.get("/api/admin/candidates?account_type=conduite", headers=headers)
    assert res.status_code == 200, res.text
    rows = res.json()["candidates"]["data"]
    names = [c["name"] for c in rows]
    assert "Conduite One" in names
    assert "Code One" not in names
    row = next(c for c in rows if c["name"] == "Conduite One")
    assert row["account_type"] == "conduite"
