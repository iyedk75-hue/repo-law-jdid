from motor.motor_asyncio import AsyncIOMotorClient
from beanie import init_beanie
from app.config import get_settings

settings = get_settings()


async def init_db():
    from app.models.models import (
        AutoSchool, User, ExamSchedule,
        Question, QuestionOption, QuizAnswer, QuizSession,
        Course, CourseResource, LoginLog,
        Notification, ActiveSession, AppSettings,
        Car, DrivingSession,
    )
    client = AsyncIOMotorClient(settings.MONGODB_URL)
    await init_beanie(
        database=client[settings.MONGODB_DB],
        document_models=[
            AutoSchool, User, ExamSchedule,
            Question, QuestionOption, QuizAnswer, QuizSession,
            Course, CourseResource, LoginLog,
            Notification, ActiveSession, AppSettings,
            Car, DrivingSession,
        ],
    )
