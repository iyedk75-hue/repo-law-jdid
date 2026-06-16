"""Super-admin notifications: read-only feed (includes account_type_changed audit rows)."""

from fastapi import APIRouter, Depends, Query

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
    return {
        "notifications": {"data": [_out(n) for n in rows], "total": total,
                          "last_page": max(1, -(-total // PER_PAGE))},
    }
