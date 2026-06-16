"""Admin exams CRUD — uses ExamSchedule model."""

from datetime import datetime, timezone, timedelta

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_admin, clear_user_sessions
from app.datetime_utils import parse_exam_dt
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import ExamSchedule, Notification, User, AutoSchool
from app.schemas.schemas import ExamCreate, ExamUpdate
from pydantic import BaseModel
from app.notifications import notify_type_change, notify_candidate_deactivated

router = APIRouter(prefix="/exams", tags=["admin-exams"])
PER_PAGE = DEFAULT_PAGE_SIZE


class ExamFollowupResolve(BaseModel):
    result: str  # "passed" | "failed"



@router.get("/followups")
async def followups(user: User = Depends(require_admin)):
    """School-admin nudge: active 'code' candidates whose scheduled exam was 24h+
    ago and who still haven't been moved to 'conduite' — "did this candidate pass?"."""
    if not user.auto_school_id:
        return {"followups": []}
    now = datetime.now(timezone.utc)
    rows = await ExamSchedule.find(
        ExamSchedule.auto_school_id == user.auto_school_id,
        ExamSchedule.status == "scheduled",
    ).sort(+ExamSchedule.exam_date).to_list()
    out = []
    for e in rows:
        dt = parse_exam_dt(e.exam_date)
        if dt is None or now < dt + timedelta(hours=24):
            continue
        candidate = await User.get(e.user_id)
        if (not candidate or candidate.status != "active"
                or getattr(candidate, "account_type", "code") != "code"):
            continue
        out.append({
            "exam_id": str(e.id),
            "exam_date": e.exam_date,
            "candidate_id": str(candidate.id),
            "candidate_name": candidate.name,
            "candidate_avatar": candidate.profile_avatar_url,
        })
    return {"followups": out}


@router.post("/{exam_id}/followup")
async def resolve_followup(exam_id: str, body: ExamFollowupResolve,
                           user: User = Depends(require_admin)):
    """Resolve a 24h exam follow-up. passed -> promote to conduite; failed -> deactivate.

    Atomic, school-scoped. The super admin is informed (read-only) either way.
    """
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    if body.result not in ("passed", "failed"):
        raise HTTPException(status_code=422, detail={"errors": {"result": ["Invalid result"]}})
    try:
        eid = PydanticObjectId(exam_id)
    except Exception:
        raise HTTPException(status_code=404, detail="Exam not found")
    exam = await ExamSchedule.find_one(
        ExamSchedule.id == eid,
        ExamSchedule.auto_school_id == user.auto_school_id,
    )
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.status != "scheduled":
        raise HTTPException(status_code=409, detail="Exam already resolved")
    candidate = await User.get(exam.user_id)
    if not candidate or getattr(candidate, "account_type", "code") != "code":
        raise HTTPException(status_code=409, detail="Candidate not in code phase")

    if body.result == "passed":
        exam.status = "passed"
        old_type = candidate.account_type
        candidate.account_type = "conduite"
        await exam.save()
        await candidate.save()
        await notify_type_change(candidate, old_type, "conduite", user, override=False)
    else:  # failed -> deactivate (keep the school quota slot)
        exam.status = "failed"
        candidate.status = "inactive"
        await exam.save()
        await candidate.save()
        await clear_user_sessions(candidate.id)
        await notify_candidate_deactivated(candidate, user, reason="exam_failed")

    return {
        "result": body.result,
        "candidate_id": str(candidate.id),
        "account_type": candidate.account_type,
        "status": candidate.status,
    }


@router.get("")
async def index(page: int = Query(1, ge=1), user: User = Depends(require_admin)):
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    filters = [ExamSchedule.auto_school_id == user.auto_school_id]

    total = await ExamSchedule.find(*filters).count()
    rows = await ExamSchedule.find(*filters).sort(-ExamSchedule.id).skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()

    data = []
    for e in rows:
        candidate = await User.get(e.user_id)
        data.append({"id": str(e.id),
                      "user_id": str(e.user_id),
                      "user_name": candidate.name if candidate else "",
                      "user_email": candidate.email if candidate else None,
                      "user_phone": candidate.phone if candidate else None,
                      "user_avatar": candidate.profile_avatar_url if candidate else None,
                      "user_account_type": getattr(candidate, "account_type", "code") if candidate else "code",
                      "exam_date": e.exam_date, "status": e.status, "note": e.note})

    return {
        "exams": {"data": data, "total": total, "last_page": max(1, -(-total // PER_PAGE))},
        "total": total,
    }


@router.get("/create")
async def create_form(user: User = Depends(require_admin)):
    if not user.auto_school_id:
        raise HTTPException(status_code=403, detail="Admin is not assigned to an auto-school")
    candidates = await User.find(User.role == "candidate", User.auto_school_id == user.auto_school_id).to_list()

    # Mark candidates who already have a scheduled exam
    scheduled_exams = await ExamSchedule.find(
        ExamSchedule.auto_school_id == user.auto_school_id,
        ExamSchedule.status == "scheduled",
    ).to_list()
    scheduled_user_ids = {e.user_id for e in scheduled_exams}

    return {"candidates": [
        {
            "id": str(c.id),
            "name": c.name,
            "email": c.email,
            "account_type": getattr(c, "account_type", "code"),
            "profile_avatar_url": c.profile_avatar_url,
            "has_scheduled": c.id in scheduled_user_ids,
        }
        for c in candidates
    ]}


@router.post("")
async def create(body: ExamCreate, user: User = Depends(require_admin)):
    candidate = await User.get(PydanticObjectId(body.user_id))
    if not candidate or candidate.role != "candidate":
        raise HTTPException(status_code=404, detail="Candidate not found")
    if candidate.auto_school_id != user.auto_school_id:
        raise HTTPException(status_code=403, detail="Candidate does not belong to your school")

    existing = await ExamSchedule.find_one(
        ExamSchedule.user_id == PydanticObjectId(body.user_id),
        ExamSchedule.auto_school_id == user.auto_school_id,
        ExamSchedule.status == "scheduled",
    )
    if existing:
        raise HTTPException(
            status_code=422,
            detail={"errors": {"user_id": ["Ce candidat a déjà un rendez-vous programmé."]}},
        )

    exam = ExamSchedule(
        user_id=PydanticObjectId(body.user_id), exam_date=body.exam_date,
        status=body.status, note=body.note,
        auto_school_id=candidate.auto_school_id,
    )
    await exam.insert()

    # Create an immediate notification for the candidate
    await Notification(
        user_id=candidate.id,
        title="Rendez-vous d'examen programmé",
        message=f"Un rendez-vous d'examen a été programmé pour vous le {body.exam_date}.",
        type="exam_reminder",
    ).insert()

    return {"id": str(exam.id), "user_name": candidate.name if candidate else "",
            "exam_date": exam.exam_date, "status": exam.status, "note": exam.note}


@router.get("/{exam_id}/edit")
async def edit_form(exam_id: str, user: User = Depends(require_admin)):
    exam = await ExamSchedule.get(PydanticObjectId(exam_id))
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.auto_school_id != user.auto_school_id:
        raise HTTPException(status_code=403, detail="Exam does not belong to your school")
    candidate = await User.get(exam.user_id)
    return {"id": str(exam.id), "user_name": candidate.name if candidate else "",
            "exam_date": exam.exam_date, "status": exam.status, "note": exam.note}


@router.patch("/{exam_id}")
async def update(exam_id: str, body: ExamUpdate, user: User = Depends(require_admin)):
    exam = await ExamSchedule.get(PydanticObjectId(exam_id))
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.auto_school_id != user.auto_school_id:
        raise HTTPException(status_code=403, detail="Exam does not belong to your school")
    if body.exam_date is not None:
        exam.exam_date = body.exam_date
    if body.status is not None:
        exam.status = body.status
    if body.note is not None:
        exam.note = body.note
    await exam.save()
    candidate = await User.get(exam.user_id)
    return {"id": str(exam.id), "user_name": candidate.name if candidate else "",
            "exam_date": exam.exam_date, "status": exam.status, "note": exam.note}


@router.delete("/{exam_id}", status_code=204)
async def delete(exam_id: str, user: User = Depends(require_admin)):
    exam = await ExamSchedule.get(PydanticObjectId(exam_id))
    if not exam:
        raise HTTPException(status_code=404, detail="Exam not found")
    if exam.auto_school_id != user.auto_school_id:
        raise HTTPException(status_code=403, detail="Exam does not belong to your school")
    await exam.delete()
