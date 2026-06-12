"""Admin auto-schools CRUD — Super Admin only.

Each school has exactly ONE admin account (1:1). The admin is created
together with the school and managed inline.
"""

from datetime import datetime, timezone

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query, Form

from app.deps import require_super_admin, hash_password, clear_sessions_for_user_ids
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import AutoSchool, LoginLog, User

router = APIRouter(prefix="/auto-schools", tags=["admin-auto-schools"])
PER_PAGE = DEFAULT_PAGE_SIZE


def _parse_max_candidates(raw_value: str | None) -> int:
    if raw_value is None:
        return 0
    value = raw_value.strip()
    if value == "":
        return 0
    if not value.isdigit():
        raise HTTPException(status_code=422, detail={"errors": {"max_candidates": ["Max candidates must be a non-negative integer"]}})
    return int(value)


async def _get_school_admin(school_id: PydanticObjectId) -> User | None:
    """Return the single admin user for a school (if any)."""
    return await User.find_one(User.auto_school_id == school_id, User.role == "admin")


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_super_admin)):
    total = await AutoSchool.find().count()
    rows = await AutoSchool.find().sort(-AutoSchool.id).skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()

    data = []
    for s in rows:
        admin = await _get_school_admin(s.id)
        candidate_count = await User.find(User.auto_school_id == s.id, User.role == "candidate").count()
        data.append({"id": str(s.id), "name": s.name, "address": s.address, "city": s.city,
                      "phone": s.whatsapp_phone, "whatsapp_phone": s.whatsapp_phone,
                      "max_candidates": s.max_candidates,
                      "is_active": s.is_active,
                      "admin_id": str(admin.id) if admin else None,
                      "admin_status": admin.status if admin else None,
                      "admin_email": admin.email if admin else None,
                      "candidate_count": candidate_count})
    return {"schools": {"data": data, "total": total, "last_page": max(1, -(-total // PER_PAGE))}}


@router.post("")
async def create(
    name: str = Form(...), address: str = Form(""), phone: str = Form(...),
    city: str = Form(""), max_candidates: str = Form("0"),
    admin_name: str = Form(...), admin_email: str = Form(...),
    admin_phone: str = Form(""),
    admin_password: str = Form(...), admin_password_confirmation: str = Form(...),
    user: User = Depends(require_super_admin),
):
    max_cand_val = _parse_max_candidates(max_candidates)

    # The school's WhatsApp number is mandatory — it powers the candidates'
    # in-app "Contact your auto-school on WhatsApp" button.
    if not phone.strip():
        raise HTTPException(status_code=422, detail={"errors": {"phone": ["WhatsApp number is required"]}})

    # Validate admin credentials
    if admin_password != admin_password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"admin_password": ["Passwords don't match"]}})
    existing = await User.find_one(User.email == admin_email)
    if existing:
        raise HTTPException(status_code=422, detail={"errors": {"admin_email": ["Email already taken"]}})
    if admin_phone:
        existing_phone = await User.find_one(User.phone == admin_phone)
        if existing_phone:
            raise HTTPException(status_code=422, detail={"errors": {"admin_phone": ["Phone already taken"]}})

    school = AutoSchool(name=name, city=city or None, address=address or None,
                        whatsapp_phone=phone or None, max_candidates=max_cand_val, is_active=True)
    await school.insert()

    # Create the single admin account for this school
    admin = User(
        name=admin_name, email=admin_email, phone=admin_phone or None,
        password_hash=hash_password(admin_password),
        role="admin", status="active", auto_school_id=school.id,
    )
    await admin.insert()

    return {"id": str(school.id), "name": school.name, "address": school.address,
            "city": school.city, "phone": school.whatsapp_phone,
            "max_candidates": school.max_candidates, "is_active": school.is_active}


@router.get("/{school_id}/edit")
async def edit_form(school_id: str, user: User = Depends(require_super_admin)):
    school = await AutoSchool.get(PydanticObjectId(school_id))
    if not school:
        raise HTTPException(status_code=404, detail="Auto-school not found")
    admin = await _get_school_admin(school.id)
    return {
        "autoSchool": {
            "id": str(school.id), "name": school.name, "address": school.address,
            "city": school.city, "phone": school.whatsapp_phone,
            "whatsapp_phone": school.whatsapp_phone,
            "max_candidates": school.max_candidates, "is_active": school.is_active,
            "admin_name": admin.name if admin else "",
            "admin_email": admin.email if admin else "",
            "admin_phone": admin.phone if admin else "",
        },
    }


@router.put("/{school_id}")
async def update(
    school_id: str,
    name: str = Form(""), address: str = Form(""), phone: str = Form(""),
    city: str = Form(""), max_candidates: str = Form("0"),
    is_active: str = Form(None),
    admin_name: str = Form(""), admin_email: str = Form(""),
    admin_phone: str = Form(""),
    admin_password: str = Form(""),
    user: User = Depends(require_super_admin),
):
    school = await AutoSchool.get(PydanticObjectId(school_id))
    if not school:
        raise HTTPException(status_code=404, detail="Auto-school not found")
    if name:
        school.name = name
    if city:
        school.city = city
    if address:
        school.address = address
    if phone:
        school.whatsapp_phone = phone

    school.max_candidates = _parse_max_candidates(max_candidates)

    # Prevent reducing quota below the current active candidate count
    current_count = await User.find(
        User.auto_school_id == school.id,
        User.role == "candidate",
        User.status == "active",
    ).count()
    if current_count > school.max_candidates:
        raise HTTPException(
                status_code=422,
                detail={
                    "errors": {
                        "max_candidates": [
                            f"Cette école a actuellement {current_count} candidats actifs. "
                            f"Désactivez d'abord des candidats avant de réduire le quota à {school.max_candidates}."
                        ]
                    }
                },
            )

    # Handle is_active toggle + cascade deactivation to candidates
    if is_active is not None:
        new_active = is_active.lower() in ("true", "1")
        was_active = school.is_active
        school.is_active = new_active

        # Cascade: if school is being deactivated, deactivate all its candidates
        if was_active and not new_active:
            affected_candidates = await User.find(
                User.auto_school_id == school.id,
                User.role == "candidate",
                User.status == "active",
            ).to_list()
            await User.find(
                User.auto_school_id == school.id,
                User.role == "candidate",
                User.status == "active",
            ).update({"$set": {"status": "inactive", "updated_at": datetime.now(timezone.utc)}})
            await clear_sessions_for_user_ids([u.id for u in affected_candidates])

    school.updated_at = datetime.now(timezone.utc)
    await school.save()

    # Update the school's admin account
    admin = await _get_school_admin(school.id)
    if admin:
        if admin_name:
            admin.name = admin_name
        if admin_email and admin_email != admin.email:
            dup = await User.find_one(User.email == admin_email, User.id != admin.id)
            if dup:
                raise HTTPException(status_code=422, detail={"errors": {"admin_email": ["Email already taken"]}})
            admin.email = admin_email
        if admin_phone:
            admin.phone = admin_phone
        if admin_password:
            admin.password_hash = hash_password(admin_password)
        await admin.save()

    return {"id": str(school.id), "name": school.name, "address": school.address,
            "city": school.city, "phone": school.whatsapp_phone,
            "max_candidates": school.max_candidates, "is_active": school.is_active}


@router.patch("/{school_id}/deactivate")
async def deactivate(school_id: str, user: User = Depends(require_super_admin)):
    school = await AutoSchool.get(PydanticObjectId(school_id))
    if not school:
        raise HTTPException(status_code=404, detail="Auto-school not found")
    school.is_active = False
    school.updated_at = datetime.now(timezone.utc)
    await school.save()
    # Cascade: deactivate all candidates and the admin of this school
    affected_users = await User.find(
        User.auto_school_id == school.id,
        User.status == "active",
    ).to_list()
    await User.find(
        User.auto_school_id == school.id,
        User.status == "active",
    ).update({"$set": {"status": "inactive", "updated_at": datetime.now(timezone.utc)}})
    await clear_sessions_for_user_ids([u.id for u in affected_users])
    return {"is_active": False}


@router.patch("/{school_id}/activate")
async def activate(school_id: str, user: User = Depends(require_super_admin)):
    school = await AutoSchool.get(PydanticObjectId(school_id))
    if not school:
        raise HTTPException(status_code=404, detail="Auto-school not found")
    school.is_active = True
    school.updated_at = datetime.now(timezone.utc)
    await school.save()
    # Re-activate the school admin account
    admin = await _get_school_admin(school.id)
    if admin:
        admin.status = "active"
        admin.updated_at = datetime.now(timezone.utc)
        await admin.save()
    school_users = await User.find(User.auto_school_id == school.id).to_list()
    if school_users:
        await LoginLog.find({"user_id": {"$in": [u.id for u in school_users]}}).delete()
    return {"is_active": True}
