"""Test fixtures: an in-memory Mongo (mongomock-motor) + httpx ASGI client.

No real MongoDB is required. We initialise Beanie ourselves against a mock
client and drive the FastAPI app through httpx's ASGITransport, which does NOT
run the app lifespan — so the real init_db() and the background loop never start.
"""

import os

# Disable request rate limiting for the test suite (must be set before the app
# — and therefore app.ratelimit — is imported).
os.environ.setdefault("RATE_LIMIT_ENABLED", "false")

import pytest
import pytest_asyncio
from beanie import init_beanie
from httpx import ASGITransport, AsyncClient
from mongomock_motor import AsyncMongoMockClient

from app.main import app
from app.deps import hash_password
from app.models.models import (
    AutoSchool, User, ExamSchedule, Question, QuestionOption, QuizAnswer,
    QuizSession, Course, CourseResource, LoginLog, Notification, ActiveSession, AppSettings,
    Car, DrivingSession,
)

DOCUMENT_MODELS = [
    AutoSchool, User, ExamSchedule, Question, QuestionOption, QuizAnswer,
    QuizSession, Course, CourseResource, LoginLog, Notification, ActiveSession, AppSettings,
    Car, DrivingSession,
]

# A stable device id reused across a test's requests (matches the 3-device policy).
DEVICE_ID = "TEST-DEVICE-0001"

CANDIDATE_EMAIL = "candidate@test.tn"
ADMIN_EMAIL = "admin@test.tn"
PASSWORD = "Passw0rd!"


@pytest_asyncio.fixture
async def seeded_db():
    """Fresh mock DB with one school, one active candidate, one school admin."""
    client = AsyncMongoMockClient()
    await init_beanie(database=client["massar_test"], document_models=DOCUMENT_MODELS)

    # Clean slate (fixture is function-scoped but models are global singletons).
    for model in DOCUMENT_MODELS:
        await model.delete_all()

    school = AutoSchool(name="Auto-École Test", city="Tunis", max_candidates=50, is_active=True)
    await school.insert()

    candidate = User(
        name="Candidat Test", email=CANDIDATE_EMAIL, phone="20000000",
        password_hash=hash_password(PASSWORD), role="candidate", status="active",
        auto_school_id=school.id, account_type="conduite",
    )
    await candidate.insert()

    admin = User(
        name="Admin Test", email=ADMIN_EMAIL,
        password_hash=hash_password(PASSWORD), role="admin", status="active",
        auto_school_id=school.id,
    )
    await admin.insert()

    super_admin = User(
        name="Super Admin", email="super@test.tn",
        password_hash=hash_password(PASSWORD), role="super_admin", status="active",
    )
    await super_admin.insert()

    return {"school": school, "candidate": candidate, "admin": admin, "super_admin": super_admin}


@pytest_asyncio.fixture
async def client(seeded_db):
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", headers={"X-Device-Id": DEVICE_ID}) as c:
        yield c
