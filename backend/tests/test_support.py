"""Tests for the chatbot support-contact endpoint."""

import pytest

from tests.conftest import CANDIDATE_EMAIL, PASSWORD, DEVICE_ID


def _bearer(token, verifier):
    return {"Authorization": f"Bearer {token}", "X-Session-Verifier": verifier, "X-Device-Id": DEVICE_ID}


@pytest.mark.asyncio
async def test_support_contact_returns_school_whatsapp(client, seeded_db):
    school = seeded_db["school"]
    school.whatsapp_phone = "+21620000000"
    await school.save()

    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    res = await client.get("/api/support-contact", headers=_bearer(login["access_token"], login["session_verifier"]))
    assert res.status_code == 200, res.text
    assert res.json()["whatsapp"] == "+21620000000"


@pytest.mark.asyncio
async def test_support_contact_null_when_unset(client, seeded_db):
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    res = await client.get("/api/support-contact", headers=_bearer(login["access_token"], login["session_verifier"]))
    assert res.status_code == 200
    assert res.json()["whatsapp"] is None


@pytest.mark.asyncio
async def test_support_contact_requires_auth(client):
    res = await client.get("/api/support-contact")
    assert res.status_code == 401
