"""Mobile bearer-auth tests + a regression guard that web cookie login still works.

Run with:  cd backend && pytest
"""

import pytest

from tests.conftest import CANDIDATE_EMAIL, ADMIN_EMAIL, PASSWORD, DEVICE_ID


def _bearer_headers(token: str, verifier: str) -> dict:
    return {
        "Authorization": f"Bearer {token}",
        "X-Session-Verifier": verifier,
        "X-Device-Id": DEVICE_ID,
    }


@pytest.mark.asyncio
async def test_mobile_login_returns_token(client):
    res = await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})
    assert res.status_code == 200, res.text
    body = res.json()
    assert body["token_type"] == "bearer"
    assert body["access_token"]
    assert body["session_verifier"]
    assert body["user"]["role"] == "candidate"
    # Mobile login returns tokens in the body, NOT as cookies.
    assert "access_token" not in res.cookies


@pytest.mark.asyncio
async def test_mobile_bearer_reuses_existing_route(client):
    """The app calls the SAME /api routes the web uses, authed by bearer token."""
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    headers = _bearer_headers(login["access_token"], login["session_verifier"])

    # /api/mobile/user
    me = await client.get("/api/mobile/user", headers=headers)
    assert me.status_code == 200, me.text
    assert me.json()["user"]["email"] == CANDIDATE_EMAIL

    # Existing candidate dashboard route — no mobile-specific shim needed.
    dash = await client.get("/api/candidate/dashboard", headers=headers)
    assert dash.status_code == 200, dash.text
    assert "quizSessions" in dash.json()


@pytest.mark.asyncio
async def test_bearer_requires_valid_verifier(client):
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    bad = {
        "Authorization": f"Bearer {login['access_token']}",
        "X-Session-Verifier": "wrong-verifier",
        "X-Device-Id": DEVICE_ID,
    }
    res = await client.get("/api/mobile/user", headers=bad)
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_no_token_is_unauthorized(client):
    res = await client.get("/api/candidate/dashboard")
    assert res.status_code == 401


@pytest.mark.asyncio
async def test_candidate_token_cannot_access_admin_routes(client):
    """Role isolation: a candidate bearer token is rejected by admin routes."""
    login = (await client.post("/api/mobile/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})).json()
    headers = _bearer_headers(login["access_token"], login["session_verifier"])
    res = await client.get("/api/admin/candidates", headers=headers)
    assert res.status_code in (401, 403)


@pytest.mark.asyncio
async def test_mobile_admin_login_and_access(client):
    login = await client.post("/api/mobile/admin/login", json={"email": ADMIN_EMAIL, "password": PASSWORD})
    assert login.status_code == 200, login.text
    body = login.json()
    assert body["user"]["role"] == "admin"
    headers = _bearer_headers(body["access_token"], body["session_verifier"])
    res = await client.get("/api/admin/dashboard", headers=headers)
    assert res.status_code == 200, res.text


@pytest.mark.asyncio
async def test_mobile_admin_login_rejects_candidate(client):
    res = await client.post("/api/mobile/admin/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})
    assert res.status_code == 422


# ─────────── Regression: the WEB cookie flow must be unchanged ───────────

@pytest.mark.asyncio
async def test_web_cookie_login_still_works(client):
    """Guards against the mobile changes breaking the existing browser login."""
    res = await client.post("/api/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})
    assert res.status_code == 200, res.text
    assert res.json()["user"]["email"] == CANDIDATE_EMAIL
    # Web login still issues HTTP-only cookies (token NOT in the JSON body).
    assert "access_token" in res.cookies
    assert "access_token" not in res.json()


@pytest.mark.asyncio
async def test_web_cookie_session_can_call_api(client):
    """After web login, the cookie jar alone authorizes existing routes (no bearer)."""
    await client.post("/api/login", json={"email": CANDIDATE_EMAIL, "password": PASSWORD})
    # httpx keeps the Set-Cookie jar on the client; CSRF only applies to writes.
    res = await client.get("/api/candidate/dashboard")
    assert res.status_code == 200, res.text
