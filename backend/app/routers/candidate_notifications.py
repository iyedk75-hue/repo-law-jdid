"""Candidate notifications — list and mark as read."""

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, Query

from app.deps import require_candidate
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import Notification, User

router = APIRouter(prefix="/candidate/notifications", tags=["candidate-notifications"])
PER_PAGE = DEFAULT_PAGE_SIZE


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_candidate)):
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
                    "created_at": utc_iso(n.created_at),
                }
                for n in rows
            ],
            "total": total,
            "last_page": max(1, -(-total // PER_PAGE)),
        },
        "unreadCount": unread_count,
    }


@router.patch("/{notification_id}/read")
async def mark_read(notification_id: str, user: User = Depends(require_candidate)):
    notif = await Notification.find_one(
        Notification.id == PydanticObjectId(notification_id),
        Notification.user_id == user.id,
    )
    if notif:
        notif.is_read = True
        await notif.save()
    return {"ok": True}


@router.post("/read-all")
async def mark_all_read(user: User = Depends(require_candidate)):
    await Notification.find(
        Notification.user_id == user.id, Notification.is_read == False
    ).update({"$set": {"is_read": True}})
    return {"ok": True}
