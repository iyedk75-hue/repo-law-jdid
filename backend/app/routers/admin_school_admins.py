"""Admin school admins CRUD (nested under auto-schools)."""

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_super_admin, hash_password, clear_user_sessions
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import AutoSchool, User
from app.schemas.schemas import SchoolAdminCreate, SchoolAdminUpdate

router = APIRouter(prefix="/auto-schools/{school_id}/admins", tags=["admin-school-admins"])
PER_PAGE = DEFAULT_PAGE_SIZE


async def _get_school(school_id: str) -> AutoSchool:
    school = await AutoSchool.get(PydanticObjectId(school_id))
    if not school:
        raise HTTPException(status_code=404, detail="Auto-school not found")
    return school


@router.get("")
async def index(school_id: str, page: int = Query(1, ge=1),
                user: User = Depends(require_super_admin)):
    school = await _get_school(school_id)
    sid = PydanticObjectId(school_id)
    total = await User.find(User.auto_school_id == sid, User.role == "admin").count()
    rows = await User.find(
        User.auto_school_id == sid, User.role == "admin"
    ).sort(-User.id).skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()

    candidates_count = await User.find(User.auto_school_id == sid, User.role == "candidate").count()

    return {
        "school": {"name": school.name, "admins_count": total,
                    "candidates_count": candidates_count, "city": school.city or ""},
        "admins": {
            "data": [{"id": str(a.id), "name": a.name, "email": a.email, "phone": a.phone, "status": a.status} for a in rows],
            "total": total, "last_page": max(1, -(-total // PER_PAGE)),
        },
    }


@router.post("")
async def create(school_id: str, body: SchoolAdminCreate,
                 user: User = Depends(require_super_admin)):
    await _get_school(school_id)
    if body.password != body.password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Passwords don't match"]}})
    existing = await User.find_one(User.email == body.email)
    if existing:
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
    admin = User(name=body.name, email=body.email, phone=body.phone,
                 password_hash=hash_password(body.password),
                 role="admin", status=body.status, auto_school_id=PydanticObjectId(school_id))
    await admin.insert()
    return {"id": str(admin.id), "name": admin.name, "email": admin.email, "phone": admin.phone, "status": admin.status}


@router.get("/{admin_id}/edit")
async def edit_form(school_id: str, admin_id: str,
                    user: User = Depends(require_super_admin)):
    await _get_school(school_id)
    admin = await User.find_one(
        User.id == PydanticObjectId(admin_id),
        User.auto_school_id == PydanticObjectId(school_id),
        User.role == "admin",
    )
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    return {"admin": {"id": str(admin.id), "name": admin.name, "email": admin.email, "phone": admin.phone, "status": admin.status}}


@router.patch("/{admin_id}")
async def update(school_id: str, admin_id: str, body: SchoolAdminUpdate,
                 user: User = Depends(require_super_admin)):
    await _get_school(school_id)
    admin = await User.find_one(
        User.id == PydanticObjectId(admin_id),
        User.auto_school_id == PydanticObjectId(school_id),
        User.role == "admin",
    )
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    if body.name is not None:
        admin.name = body.name
    if body.email is not None and body.email != admin.email:
        dup = await User.find_one(User.email == body.email, User.id != PydanticObjectId(admin_id))
        if dup:
            raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
        admin.email = body.email
    if body.phone is not None:
        admin.phone = body.phone
    if body.status is not None:
        admin.status = body.status
    await admin.save()
    if admin.status == "inactive":
        await clear_user_sessions(admin.id)
    return {"id": str(admin.id), "name": admin.name, "email": admin.email, "phone": admin.phone, "status": admin.status}


@router.delete("/{admin_id}", status_code=204)
async def delete(school_id: str, admin_id: str,
                 user: User = Depends(require_super_admin)):
    await _get_school(school_id)
    admin = await User.find_one(
        User.id == PydanticObjectId(admin_id),
        User.auto_school_id == PydanticObjectId(school_id),
        User.role == "admin",
    )
    if not admin:
        raise HTTPException(status_code=404, detail="Admin not found")
    await admin.delete()
