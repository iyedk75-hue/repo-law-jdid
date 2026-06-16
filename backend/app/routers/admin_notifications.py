"""School-admin notifications: lazy materialization on read + feed/read endpoints.

A school admin has no cron, so time-based notifications are created on demand:
when the admin opens the bell, ensure_admin_notifications() inserts any MISSING
rows (deduped by (user_id, type, ref_id)) for the admin's school, then the feed
is returned like candidate notifications.
"""

from datetime import datetime, timezone, timedelta

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, Query

from app.deps import require_school_admin
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import (
    Notification, User, ExamSchedule, DrivingSession, QuizSession, Question,
)

router = APIRouter(prefix="/notifications", tags=["admin-notifications"])
PER_PAGE = DEFAULT_PAGE_SIZE


def _parse_exam_dt(value: str):
    """Parse an 'YYYY-MM-DD' (or ISO) exam/session date to an aware UTC datetime."""
    if not value:
        return None
    raw = value.strip().replace("Z", "")
    for candidate in (raw, raw[:10]):
        try:
            dt = datetime.fromisoformat(candidate)
        except ValueError:
            continue
        return dt if dt.tzinfo else dt.replace(tzinfo=timezone.utc)
    return None


async def _ensure_row(admin_id, type_, ref_id, meta, title, message):
    """Insert a notification only if one with the same (user, type, ref) is absent."""
    exists = await Notification.find_one(
        Notification.user_id == admin_id,
        Notification.type == type_,
        Notification.ref_id == ref_id,
    )
    if exists:
        return
    await Notification(
        user_id=admin_id, title=title, message=message, type=type_,
        ref_id=ref_id, meta=meta,
    ).insert()


async def ensure_admin_notifications(admin: User) -> None:
    if not admin.auto_school_id:
        return
    sid = admin.auto_school_id
    now = datetime.now(timezone.utc)
    today = now.date()
    tomorrow = today + timedelta(days=1)

    exams = await ExamSchedule.find(
        ExamSchedule.auto_school_id == sid, ExamSchedule.status == "scheduled"
    ).to_list()
    for e in exams:
        dt = _parse_exam_dt(e.exam_date)
        if dt is None:
            continue
        cand = await User.get(e.user_id)
        if not cand or cand.status != "active":
            continue
        meta = {"candidate_id": str(cand.id), "candidate_name": cand.name, "exam_date": e.exam_date}
        if dt.date() in (today, tomorrow):
            await _ensure_row(
                admin.id, "exam_upcoming", e.id, meta,
                "Examen à venir", f"{cand.name} a un examen le {e.exam_date}.",
            )


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_school_admin)):
    await ensure_admin_notifications(user)

    filters = [Notification.user_id == user.id]
    total = await Notification.find(*filters).count()
    rows = await (
        Notification.find(*filters)
        .sort(-Notification.created_at)
        .skip((page - 1) * PER_PAGE)
        .limit(PER_PAGE)
        .to_list()
    )
    unread_count = await Notification.find(
        Notification.user_id == user.id, Notification.is_read == False
    ).count()

    return {
        "notifications": {
            "data": [
                {
                    "id": str(n.id),
                    "title": n.title,
                    "message": n.message,
                    "type": n.type,
                    "is_read": n.is_read,
                    "ref_id": str(n.ref_id) if n.ref_id else None,
                    "meta": n.meta or {},
                    "created_at": utc_iso(n.created_at),
                }
                for n in rows
            ],
            "total": total,
            "last_page": max(1, -(-total // PER_PAGE)),
        },
        "unreadCount": unread_count,
    }
