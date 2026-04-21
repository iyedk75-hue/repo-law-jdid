"""Global app settings management (super admin only)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.deps import require_super_admin
from app.models.models import AppSettings, User

router = APIRouter(prefix="/settings", tags=["settings"])


async def _get_or_create_settings() -> AppSettings:
    doc = await AppSettings.find_one(AppSettings.key == "global")
    if not doc:
        doc = AppSettings(key="global")
        await doc.insert()
    return doc


@router.get("")
async def get_settings(user: User = Depends(require_super_admin)):
    doc = await _get_or_create_settings()
    return {
        "quiz_timer_minutes": doc.quiz_timer_minutes,
        "quiz_timer_seconds": doc.quiz_timer_seconds,
        "final_exam_question_count": doc.final_exam_question_count,
    }


@router.patch("")
async def update_settings(body: dict, user: User = Depends(require_super_admin)):
    doc = await _get_or_create_settings()

    if "quiz_timer_minutes" in body:
        val = int(body["quiz_timer_minutes"])
        if val < 0:
            val = 0
        doc.quiz_timer_minutes = val

    if "quiz_timer_seconds" in body:
        val = int(body["quiz_timer_seconds"])
        if val < 0:
            val = 0
        if val > 59:
            val = 59
        doc.quiz_timer_seconds = val

    if "final_exam_question_count" in body:
        val = int(body["final_exam_question_count"])
        if val < 1:
            val = 1
        doc.final_exam_question_count = val

    doc.updated_at = datetime.now(timezone.utc)
    await doc.save()

    return {
        "quiz_timer_minutes": doc.quiz_timer_minutes,
        "quiz_timer_seconds": doc.quiz_timer_seconds,
        "final_exam_question_count": doc.final_exam_question_count,
    }
