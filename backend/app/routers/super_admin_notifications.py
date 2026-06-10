"""Super-admin notifications: list actionable items + approve/reject type requests."""

from datetime import datetime, timezone

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_super_admin
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import Notification, User

router = APIRouter(prefix="/notifications", tags=["super-admin-notifications"])
PER_PAGE = DEFAULT_PAGE_SIZE


def _out(n: Notification) -> dict:
    return {
        "id": str(n.id),
        "title": n.title,
        "message": n.message,
        "type": n.type,
        "action_type": n.action_type,
        "ref_id": str(n.ref_id) if n.ref_id else None,
        "status": n.status,
        "meta": n.meta,
        "is_read": n.is_read,
        "created_at": utc_iso(n.created_at),
    }


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_super_admin)):
    filters = [Notification.user_id == user.id]
    total = await Notification.find(*filters).count()
    rows = await (
        Notification.find(*filters).sort(-Notification.created_at)
        .skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()
    )
    pending = await Notification.find(
        Notification.user_id == user.id,
        Notification.action_type == "account_type_request",
        Notification.status == "pending",
    ).count()
    return {
        "notifications": {"data": [_out(n) for n in rows], "total": total,
                          "last_page": max(1, -(-total // PER_PAGE))},
        "pendingCount": pending,
    }


async def _load_pending(notification_id: str, user: User) -> Notification:
    notif = await Notification.find_one(
        Notification.id == PydanticObjectId(notification_id),
        Notification.user_id == user.id,
    )
    if not notif or notif.action_type != "account_type_request":
        raise HTTPException(status_code=404, detail="Request not found")
    if notif.status != "pending":
        raise HTTPException(status_code=409, detail="Already resolved")
    return notif


async def _resolve_siblings(ref_id, status: str) -> None:
    await Notification.find(
        Notification.ref_id == ref_id,
        Notification.action_type == "account_type_request",
        Notification.status == "pending",
    ).update({"$set": {"status": status, "is_read": True}})


@router.post("/{notification_id}/approve")
async def approve(notification_id: str, user: User = Depends(require_super_admin)):
    notif = await _load_pending(notification_id, user)
    candidate = await User.get(notif.ref_id) if notif.ref_id else None
    if not candidate or not candidate.pending_account_type:
        await _resolve_siblings(notif.ref_id, "superseded")
        raise HTTPException(status_code=409, detail="No pending change")
    candidate.account_type = candidate.pending_account_type
    candidate.pending_account_type = None
    candidate.pending_account_type_by = None
    candidate.pending_account_type_at = None
    candidate.updated_at = datetime.now(timezone.utc)
    await candidate.save()
    await _resolve_siblings(notif.ref_id, "approved")
    return {"ok": True, "account_type": candidate.account_type}


@router.post("/{notification_id}/reject")
async def reject(notification_id: str, user: User = Depends(require_super_admin)):
    notif = await _load_pending(notification_id, user)
    candidate = await User.get(notif.ref_id) if notif.ref_id else None
    if candidate and candidate.pending_account_type:
        candidate.pending_account_type = None
        candidate.pending_account_type_by = None
        candidate.pending_account_type_at = None
        await candidate.save()
    await _resolve_siblings(notif.ref_id, "rejected")
    return {"ok": True}
