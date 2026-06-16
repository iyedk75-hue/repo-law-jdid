"""Admin candidates CRUD."""

import os
import re
import uuid
from datetime import datetime, timezone
from bson.errors import InvalidId
from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Form, Query, UploadFile, File

from app.deps import require_admin, hash_password, clear_user_sessions
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE, normalize_per_page
from app.models.models import AutoSchool, ExamSchedule, LoginLog, Notification, QuizSession, User
from app.schemas.schemas import UserOut

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.dirname(__file__))), "uploads", "avatars")

router = APIRouter(prefix="/candidates", tags=["admin-candidates"])
PER_PAGE = DEFAULT_PAGE_SIZE


async def _notify_type_change(candidate, old_type: str, new_type: str, actor, override: bool) -> None:
    """Inform super admins (read-only) that a candidate's type changed.

    This notification IS the audit record: it carries from/to/by/override/school/time.
    The actor is not notified (a super admin changing a type doesn't ping themselves).
    """
    school_name = ""
    if candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        school_name = school.name if school else ""
    message = f"{actor.name} a changé {candidate.name} de « {old_type} » à « {new_type} »."
    if override:
        message += " (sans examen réussi enregistré)"
    supers = await User.find(User.role == "super_admin").to_list()
    for sa in supers:
        if sa.id == actor.id:
            continue
        await Notification(
            user_id=sa.id,
            title="Changement de type",
            message=message,
            type="account_type_changed",
            action_type="account_type_changed",
            ref_id=candidate.id,
            status="info",
            meta={
                "candidate_id": str(candidate.id),
                "candidate_name": candidate.name,
                "from": old_type,
                "to": new_type,
                "by_name": actor.name,
                "by_role": actor.role,
                "override": override,
                "school_name": school_name,
                "at": datetime.now(timezone.utc).isoformat(),
            },
        ).insert()


def _scope_filter(user: User):
    filters = [User.role == "candidate"]
    if user.role != "super_admin":
        if not user.auto_school_id:
            raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
        filters.append(User.auto_school_id == user.auto_school_id)
    return filters


def _normalized_max_candidates(value: int | None) -> int:
    return value or 0


def _digits_only(value: str) -> str:
    return re.sub(r"\D+", "", value or "")


def _phone_search_pattern(raw_query: str):
    digits = _digits_only(raw_query)
    if not digits:
        return None

    # Allow matching stored phone numbers even when they contain spaces,
    # dashes, parentheses, or a country-code prefix.
    parts = [re.escape(digit) for digit in digits]
    return re.compile(rf"(?:\+?\d[\s().-]*)*{r'[\s().-]*'.join(parts)}", re.IGNORECASE)


@router.get("")
async def index(
    q: str = "", auto_school_id: str | None = None,
    account_type: str | None = None,
    page: int = Query(1, ge=1),
    per_page: int = Query(PER_PAGE, ge=1, le=50),
    user: User = Depends(require_admin),
):
    per_page = normalize_per_page(per_page)
    filters = _scope_filter(user)
    q = q.strip()
    if q:
        pattern = re.compile(re.escape(q), re.IGNORECASE)
        phone_pattern = _phone_search_pattern(q)
        search_filters = [{"name": {"$regex": pattern}}, {"email": {"$regex": pattern}}]
        if phone_pattern:
            search_filters.append({"phone": {"$regex": phone_pattern}})
        else:
            search_filters.append({"phone": {"$regex": pattern}})
        filters.append({"$or": search_filters})
    if auto_school_id:
        try:
            filters.append(User.auto_school_id == PydanticObjectId(auto_school_id))
        except InvalidId:
            raise HTTPException(status_code=422, detail={"errors": {"auto_school_id": ["Invalid auto-school id"]}})
    if account_type in ("code", "conduite"):
        filters.append(User.account_type == account_type)

    total = await User.find(*filters).count()
    rows = await User.find(*filters).sort(-User.id).skip((page - 1) * per_page).limit(per_page).to_list()

    # Get schools for the dropdown
    if user.role != "super_admin" and user.auto_school_id:
        schools = [await AutoSchool.get(user.auto_school_id)]
        schools = [s for s in schools if s]
    else:
        schools = await AutoSchool.find().to_list()

    school_quota = None
    if user.role != "super_admin" and user.auto_school_id:
        school = await AutoSchool.get(user.auto_school_id)
        if school:
            school_quota = {
                "school_id": str(school.id),
                "school_name": school.name,
                "max_candidates": _normalized_max_candidates(school.max_candidates),
                "current_candidates": await User.find(
                    User.auto_school_id == school.id,
                    User.role == "candidate",
                    User.status == "active",
                ).count(),
            }
    elif auto_school_id:
        school = await AutoSchool.get(PydanticObjectId(auto_school_id))
        if school:
            school_quota = {
                "school_id": str(school.id),
                "school_name": school.name,
                "max_candidates": _normalized_max_candidates(school.max_candidates),
                "current_candidates": await User.find(
                    User.auto_school_id == school.id,
                    User.role == "candidate",
                    User.status == "active",
                ).count(),
            }

    data = []
    for c in rows:
        school_name = ""
        if c.auto_school_id:
            school = await AutoSchool.get(c.auto_school_id)
            school_name = school.name if school else ""
        data.append({
            "id": str(c.id), "name": c.name, "email": c.email, "phone": c.phone,
            "status": c.status, "auto_school_name": school_name,
            "account_type": getattr(c, "account_type", "code"),
            "profile_avatar_url": c.profile_avatar_url,
        })

    return {
        "candidates": {
            "data": data,
            "total": total, "last_page": max(1, -(-total // per_page)),
        },
        "schools": [{"id": str(s.id), "name": s.name} for s in schools],
        "schoolQuota": school_quota,
        "total": total,
    }


@router.get("/create")
async def create_form(user: User = Depends(require_admin)):
    if user.role == "super_admin":
        schools = await AutoSchool.find().to_list()
    else:
        if not user.auto_school_id:
            raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
        school = await AutoSchool.get(user.auto_school_id)
        schools = [school] if school else []
        if school:
            current_candidates_count = await User.find(
                User.auto_school_id == school.id,
                User.role == "candidate",
                User.status == "active",
            ).count()
            if current_candidates_count >= _normalized_max_candidates(school.max_candidates):
                raise HTTPException(
                    status_code=403,
                    detail=f"School has reached its candidate quota ({_normalized_max_candidates(school.max_candidates)})."
                )
    school_data = []
    for school in schools:
        school_data.append({
            "id": str(school.id),
            "name": school.name,
            "max_candidates": _normalized_max_candidates(school.max_candidates),
            "current_candidates": await User.find(
                User.auto_school_id == school.id,
                User.role == "candidate",
                User.status == "active",
            ).count(),
        })
    return {"schools": school_data}


@router.post("")
async def create(
    name: str = Form(...), email: str = Form(""), phone: str = Form(""),
    auto_school_id: str = Form(...), password: str = Form(...),
    password_confirmation: str = Form(...),
    gender: str = Form(""),
    account_type: str = Form("code"),
    profile_photo: UploadFile | None = File(None),
    user: User = Depends(require_admin),
):
    # At least email or phone required
    if not email and not phone:
        raise HTTPException(status_code=422, detail={"errors": {"email": ["Email or phone is required"]}})

    if user.role != "super_admin":
        if not user.auto_school_id:
            raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
        if not auto_school_id:
            auto_school_id = str(user.auto_school_id)
        if str(user.auto_school_id) != auto_school_id:
            raise HTTPException(status_code=403, detail="Cannot create candidate for another school")
    elif not auto_school_id:
        raise HTTPException(status_code=422, detail={"errors": {"auto_school_id": ["Auto-school is required"]}})

    if password != password_confirmation:
        raise HTTPException(status_code=422, detail={"errors": {"password": ["Passwords don't match"]}})
    if email:
        existing = await User.find_one(User.email == email)
        if existing:
            raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
    if phone:
        existing_phone = await User.find_one(User.phone == phone)
        if existing_phone:
            raise HTTPException(status_code=422, detail={"errors": {"phone": ["Phone already taken"]}})

    if account_type not in ("code", "conduite"):
        raise HTTPException(status_code=422, detail={"errors": {"account_type": ["Type invalide"]}})
    if account_type != "code" and user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Only super admin can set account type")

    # Quota check
    try:
        parsed_school_id = PydanticObjectId(auto_school_id)
    except InvalidId:
        raise HTTPException(status_code=422, detail={"errors": {"auto_school_id": ["Invalid auto-school id"]}})

    auto_school = await AutoSchool.get(parsed_school_id)
    if not auto_school:
        raise HTTPException(status_code=404, detail="Auto-School not found")

    current_candidates_count = await User.find(
        User.auto_school_id == auto_school.id, User.role == "candidate", User.status == "active"
    ).count()
    max_candidates = _normalized_max_candidates(auto_school.max_candidates)
    if current_candidates_count >= max_candidates:
        if user.role == "super_admin":
            auto_school.max_candidates = current_candidates_count + 1
            await auto_school.save()
        else:
            raise HTTPException(
                status_code=403,
                detail=f"School has reached its candidate quota ({max_candidates})."
            )

    candidate = User(
        name=name, email=email or None, phone=phone or None, auto_school_id=parsed_school_id,
        password_hash=hash_password(password), role="candidate",
        status="active", gender=gender or None, account_type=account_type,
    )
    if profile_photo and profile_photo.filename:
        allowed = {"image/jpeg", "image/png", "image/webp"}
        if profile_photo.content_type in allowed:
            os.makedirs(UPLOAD_DIR, exist_ok=True)
            ext = profile_photo.filename.rsplit(".", 1)[-1] if "." in (profile_photo.filename or "") else "jpg"
            fname = f"{uuid.uuid4().hex}.{ext}"
            contents = await profile_photo.read()
            with open(os.path.join(UPLOAD_DIR, fname), "wb") as f:
                f.write(contents)
            candidate.profile_avatar_url = f"/uploads/avatars/{fname}"
    await candidate.insert()

    # Notify the school admin when a SUPER-ADMIN adds a candidate to their school.
    # (A school admin adding their own candidate does not ping themselves.)
    if user.role == "super_admin" and candidate.auto_school_id:
        school_admin = await User.find_one(
            User.role == "admin",
            User.auto_school_id == candidate.auto_school_id,
            User.status == "active",
        )
        if school_admin:
            await Notification(
                user_id=school_admin.id,
                title="Nouveau candidat ajouté",
                message=f"{candidate.name} a été ajouté à votre auto-école par le super-admin.",
                type="candidate_added",
                ref_id=candidate.id,
                meta={"candidate_id": str(candidate.id), "candidate_name": candidate.name},
            ).insert()

    return UserOut(id=str(candidate.id), name=candidate.name, email=candidate.email,
                   phone=candidate.phone, role=candidate.role, status=candidate.status,
                   gender=candidate.gender, account_type=getattr(candidate, "account_type", "code"),
                   profile_avatar_url=candidate.profile_avatar_url).model_dump()


@router.get("/{candidate_id}")
async def show(candidate_id: str, user: User = Depends(require_admin)):
    filters = _scope_filter(user)
    filters.append(User.id == PydanticObjectId(candidate_id))
    candidate = await User.find_one(*filters)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")

    sessions = await QuizSession.find(
        QuizSession.user_id == candidate.id
    ).sort(-QuizSession.id).to_list()

    avg_score = 0.0
    completed = [s for s in sessions if s.status == "completed"]
    if completed:
        avg_score = sum(s.score for s in completed) / len(completed)

    school_name = ""
    if candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        school_name = school.name if school else ""

    exams = await ExamSchedule.find(
        ExamSchedule.user_id == candidate.id
    ).sort(-ExamSchedule.id).to_list()

    return {
        "candidate": {
            "id": str(candidate.id), "name": candidate.name, "email": candidate.email,
            "phone": candidate.phone, "status": candidate.status,
            "account_type": getattr(candidate, "account_type", "code"),
            "auto_school_name": school_name,
            "registered_at": utc_iso(candidate.created_at),
            "quiz_sessions_count": len(sessions),
            "profile_avatar_url": candidate.profile_avatar_url,
        },
        "quizSessions": [
            {"id": str(s.id), "question_category": s.question_category, "score": s.score,
             "total_questions": s.total_questions, "status": s.status,
             "started_at": utc_iso(s.started_at) or None,
             "completed_at": utc_iso(s.completed_at) or None}
            for s in sessions
        ],
        "examSchedules": [
            {"id": str(e.id), "exam_date": e.exam_date, "status": e.status, "note": e.note}
            for e in exams
        ],
        "averageQuizScore": round(avg_score, 1),
    }


@router.get("/{candidate_id}/edit")
async def edit_form(candidate_id: str, user: User = Depends(require_admin)):
    filters = _scope_filter(user)
    filters.append(User.id == PydanticObjectId(candidate_id))
    candidate = await User.find_one(*filters)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if user.role == "super_admin":
        schools = await AutoSchool.find().to_list()
    else:
        if not user.auto_school_id:
            raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
        schools = [await AutoSchool.get(user.auto_school_id)]
        schools = [s for s in schools if s]
    out = UserOut(id=str(candidate.id), name=candidate.name, email=candidate.email,
                  phone=candidate.phone, role=candidate.role, status=candidate.status,
                  gender=candidate.gender, account_type=getattr(candidate, "account_type", "code"),
                  profile_avatar_url=candidate.profile_avatar_url).model_dump()
    out["has_passed_exam"] = await ExamSchedule.find_one(
        ExamSchedule.user_id == candidate.id, ExamSchedule.status == "passed"
    ) is not None
    return {"candidate": out, "schools": [{"id": str(s.id), "name": s.name} for s in schools]}


@router.patch("/{candidate_id}")
async def update(
    candidate_id: str,
    name: str = Form(""), email: str = Form(""), phone: str = Form(""),
    auto_school_id: str | None = Form(None),
    gender: str = Form(""), status: str = Form(""),
    account_type: str = Form(""),
    password: str = Form(""),
    remove_profile_photo: str = Form(""),
    profile_photo: UploadFile | None = File(None),
    user: User = Depends(require_admin),
):
    filters = _scope_filter(user)
    filters.append(User.id == PydanticObjectId(candidate_id))
    candidate = await User.find_one(*filters)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    if password:
        if len(password) < 8:
            raise HTTPException(status_code=422, detail={"errors": {"password": ["Password must be at least 8 characters"]}})
        candidate.password_hash = hash_password(password)
    if remove_profile_photo in ("1", "true"):
        candidate.profile_avatar_url = None
    elif profile_photo and profile_photo.filename:
        allowed = {"image/jpeg", "image/png", "image/webp"}
        if profile_photo.content_type in allowed:
            os.makedirs(UPLOAD_DIR, exist_ok=True)
            ext = profile_photo.filename.rsplit(".", 1)[-1] if "." in (profile_photo.filename or "") else "jpg"
            fname = f"{uuid.uuid4().hex}.{ext}"
            contents = await profile_photo.read()
            with open(os.path.join(UPLOAD_DIR, fname), "wb") as f:
                f.write(contents)
            candidate.profile_avatar_url = f"/uploads/avatars/{fname}"
    if name:
        candidate.name = name
    if email and email != candidate.email:
        dup = await User.find_one(User.email == email, User.id != PydanticObjectId(candidate_id))
        if dup:
            raise HTTPException(status_code=422, detail={"errors": {"email": ["Email already taken"]}})
        candidate.email = email
    if phone and phone != candidate.phone:
        dup = await User.find_one(User.phone == phone, User.id != PydanticObjectId(candidate_id))
        if dup:
            raise HTTPException(status_code=422, detail={"errors": {"phone": ["Phone already taken"]}})
        candidate.phone = phone
    if gender:
        candidate.gender = gender
    # Account type (code | conduite) — applied directly to the DB.
    #  • School admin: forward-only (code → conduite). Reverting to code is super-admin only.
    #  • Soft gate: switching to conduite without a passed exam on record is allowed but flagged.
    #  • Super admins are then informed via a read-only notification (the audit record).
    if account_type and account_type != candidate.account_type:
        if account_type not in ("code", "conduite"):
            raise HTTPException(status_code=422, detail={"errors": {"account_type": ["Type invalide"]}})
        if account_type == "code" and user.role != "super_admin":
            raise HTTPException(status_code=403, detail="cannot_revert_type")
        old_type = candidate.account_type
        override = False
        if account_type == "conduite":
            passed = await ExamSchedule.find_one(
                ExamSchedule.user_id == candidate.id, ExamSchedule.status == "passed"
            )
            override = passed is None
        candidate.account_type = account_type
        await _notify_type_change(candidate, old_type, account_type, user, override)
    if status:
        if user.role != "super_admin":
            raise HTTPException(status_code=403, detail="Only super admin can change candidate status")
        was_active = candidate.status == "active"
        candidate.status = status
        # Decrement max_candidates when switching from active to inactive
        if status == "inactive" and was_active and candidate.auto_school_id:
            school = await AutoSchool.get(candidate.auto_school_id)
            if school and school.max_candidates > 0:
                school.max_candidates -= 1
                await school.save()
    if auto_school_id is not None and str(candidate.auto_school_id) != auto_school_id:
        if user.role != "super_admin" and str(user.auto_school_id) != auto_school_id:
            raise HTTPException(status_code=403, detail="Cannot transfer candidate to another school")
            
        try:
            parsed_school_id = PydanticObjectId(auto_school_id)
        except InvalidId:
            raise HTTPException(status_code=422, detail={"errors": {"auto_school_id": ["Invalid auto-school id"]}})

        target_school = await AutoSchool.get(parsed_school_id)
        if not target_school:
            raise HTTPException(status_code=404, detail="Auto-School not found")
        current_count = await User.find(User.auto_school_id == target_school.id, User.role == "candidate").count()
        target_max_candidates = _normalized_max_candidates(target_school.max_candidates)
        if current_count >= target_max_candidates:
            raise HTTPException(
                status_code=403,
                detail=f"School has reached its candidate quota ({target_max_candidates})."
            )
        candidate.auto_school_id = parsed_school_id
    await candidate.save()
    if candidate.status == "inactive":
        await clear_user_sessions(candidate.id)
    out = UserOut(id=str(candidate.id), name=candidate.name, email=candidate.email,
                  phone=candidate.phone, role=candidate.role, status=candidate.status,
                  gender=candidate.gender, account_type=getattr(candidate, "account_type", "code"),
                  profile_avatar_url=candidate.profile_avatar_url).model_dump()
    return out


@router.patch("/{candidate_id}/deactivate")
async def deactivate(candidate_id: str, user: User = Depends(require_admin)):
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Only super admin can deactivate candidates")
    filters = _scope_filter(user)
    filters.append(User.id == PydanticObjectId(candidate_id))
    candidate = await User.find_one(*filters)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    was_active = candidate.status == "active"
    candidate.status = "inactive"
    await candidate.save()
    await clear_user_sessions(candidate.id)
    # Decrement school's max_candidates when an active candidate is deactivated
    if was_active and candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        if school and school.max_candidates > 0:
            school.max_candidates -= 1
            await school.save()
    return {"status": "inactive"}


@router.patch("/{candidate_id}/activate")
async def activate(candidate_id: str, user: User = Depends(require_admin)):
    if user.role != "super_admin":
        raise HTTPException(status_code=403, detail="Only super admin can activate candidates")
    filters = _scope_filter(user)
    filters.append(User.id == PydanticObjectId(candidate_id))
    candidate = await User.find_one(*filters)
    if not candidate:
        raise HTTPException(status_code=404, detail="Candidate not found")
    was_inactive = candidate.status != "active"
    candidate.status = "active"
    await candidate.save()
    if was_inactive and candidate.auto_school_id:
        school = await AutoSchool.get(candidate.auto_school_id)
        if school:
            school.max_candidates += 1
            await school.save()
    await LoginLog.find(LoginLog.user_id == candidate.id).delete()
    return {"status": "active"}

