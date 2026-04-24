"""Admin login logs — Super Admin only."""

import re

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, Query

from app.deps import require_super_admin
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE, normalize_per_page
from app.models.models import AutoSchool, LoginLog, User

router = APIRouter(prefix="/logs", tags=["admin-logs"])
PER_PAGE = DEFAULT_PAGE_SIZE


@router.get("")
async def index(
    page: int = Query(1, ge=1),
    per_page: int = Query(PER_PAGE, ge=1, le=50),
    q: str = "",
    role: str | None = None,
    auto_school_id: str | None = None,
    user: User = Depends(require_super_admin),
):
    per_page = normalize_per_page(per_page)
    filters = []

    # Search by name or email
    q = q.strip()
    if q:
        pattern = re.compile(re.escape(q), re.IGNORECASE)
        filters.append(
            {"$or": [{"user_name": {"$regex": pattern}}, {"user_email": {"$regex": pattern}}]}
        )

    # Filter by role
    if role:
        filters.append(LoginLog.user_role == role)

    # Filter by auto-school (find users of that school, then filter logs)
    if auto_school_id:
        school_users = await User.find(
            User.auto_school_id == PydanticObjectId(auto_school_id)
        ).to_list()
        user_ids = [u.id for u in school_users]
        filters.append({"user_id": {"$in": user_ids}})

    total = await LoginLog.find(*filters).count()
    rows = await (
        LoginLog.find(*filters)
        .sort(-LoginLog.id)
        .skip((page - 1) * per_page)
        .limit(per_page)
        .to_list()
    )

    data = []
    for log in rows:
        data.append({
            "id": str(log.id),
            "user_name": log.user_name,
            "user_email": log.user_email,
            "user_role": log.user_role,
            "action": log.action,
            "device_type": log.device_type,
            "ip_address": log.ip_address,
            "device_id": log.device_id or log.mac_address or "",
            "os": log.os,
            "created_at": utc_iso(log.created_at),
        })

    schools = await AutoSchool.find().to_list()

    return {
        "logs": {
            "data": data,
            "total": total,
            "last_page": max(1, -(-total // per_page)),
        },
        "schools": [{"id": str(s.id), "name": s.name} for s in schools],
    }
