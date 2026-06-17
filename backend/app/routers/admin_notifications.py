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
from app.datetime_utils import utc_iso, parse_exam_dt
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import (
    Notification, User, ExamSchedule, DrivingSession, QuizSession, Question, Car,
)

router = APIRouter(prefix="/notifications", tags=["admin-notifications"])
PER_PAGE = DEFAULT_PAGE_SIZE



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


async def _required_categories() -> set[str]:
    """Active chapter categories (excluding the final exam) a candidate must cover.

    Mirrors the candidate quiz, which only offers categories that have active
    questions. The question bank is global (super-admin managed), so it is not
    scoped per school.
    """
    try:
        cats = await Question.get_motor_collection().distinct("category", {"is_active": True})
    except Exception:
        qs = await Question.find(Question.is_active == True).to_list()  # noqa: E712
        cats = {q.category for q in qs}
    return {c for c in cats if c and c != "final_exam"}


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
        dt = parse_exam_dt(e.exam_date)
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
        # Task 3: exam_result_due — code candidates whose exam date has passed by 24h+
        if now >= dt + timedelta(hours=24) and getattr(cand, "account_type", "code") == "code":
            await _ensure_row(
                admin.id, "exam_result_due", e.id, meta,
                "Résultat d'examen à enregistrer",
                f"L'examen de {cand.name} du {e.exam_date} est passé. Enregistrez le résultat.",
            )

    # Task 4: driving_session_today
    sessions = await DrivingSession.find(
        DrivingSession.auto_school_id == sid, DrivingSession.status == "scheduled"
    ).to_list()
    today_str = today.isoformat()
    for s in sessions:
        if s.date != today_str:
            continue
        cand = await User.get(s.user_id)
        if not cand or cand.status != "active":
            continue
        await _ensure_row(
            admin.id, "driving_session_today", s.id,
            {"candidate_id": str(cand.id), "candidate_name": cand.name, "date": s.date},
            "Séance de conduite aujourd'hui",
            f"{cand.name} a une séance de conduite aujourd'hui.",
        )

    # Task 5: candidate_ready
    required = await _required_categories()
    if required:
        candidates = await User.find(
            User.auto_school_id == sid, User.role == "candidate", User.status == "active"
        ).to_list()
        for c in candidates:
            if getattr(c, "account_type", "code") != "code":
                continue
            booked = await ExamSchedule.find_one(
                ExamSchedule.user_id == c.id, ExamSchedule.status == "scheduled"
            )
            if booked:
                continue
            done = await QuizSession.find(
                QuizSession.user_id == c.id, QuizSession.status == "completed"
            ).to_list()
            covered = {q.question_category for q in done if q.question_category and q.question_category != "final_exam"}
            if required.issubset(covered):
                await _ensure_row(
                    admin.id, "candidate_ready", c.id,
                    {"candidate_id": str(c.id), "candidate_name": c.name},
                    "Candidat prêt pour l'examen",
                    f"{c.name} a terminé toutes les leçons et peut passer l'examen.",
                )

    # Cars: maintenance (+5000 km) + insurance/inspection date reminders (7 days before, and while overdue).
    cars = await Car.find(Car.auto_school_id == sid, Car.is_active == True).to_list()  # noqa: E712
    for car in cars:
        if (car.kilometrage is not None and car.maintenance_baseline_km is not None
                and car.kilometrage - car.maintenance_baseline_km >= 5000):
            await _ensure_row(
                admin.id, "car_maintenance_due", car.id,
                {"car_id": str(car.id), "car_name": car.name, "km": car.kilometrage,
                 "baseline": car.maintenance_baseline_km},
                "Entretien à faire",
                f"Voiture {car.name} : entretien recommandé ({car.kilometrage} km).",
            )
        for dtype, dval, label in (
            ("car_insurance_due", car.insurance_date, "Assurance"),
            ("car_inspection_due", car.inspection_date, "Visite technique"),
        ):
            if not dval:
                continue
            d = parse_exam_dt(dval)
            if d is None or now < d - timedelta(days=7):
                continue
            await _ensure_row(
                admin.id, dtype, car.id,
                {"car_id": str(car.id), "car_name": car.name, "date": dval},
                f"{label} — échéance",
                f"{label} de la voiture {car.name} : {dval}.",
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


@router.patch("/{notification_id}/read")
async def mark_read(notification_id: str, user: User = Depends(require_school_admin)):
    notif = await Notification.find_one(
        Notification.id == PydanticObjectId(notification_id),
        Notification.user_id == user.id,
    )
    if notif:
        notif.is_read = True
        await notif.save()
    return {"ok": True}


@router.post("/read-all")
async def mark_all_read(user: User = Depends(require_school_admin)):
    await Notification.find(
        Notification.user_id == user.id, Notification.is_read == False
    ).update({"$set": {"is_read": True}})
    return {"ok": True}
