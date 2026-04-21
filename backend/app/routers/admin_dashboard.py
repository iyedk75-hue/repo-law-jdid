"""Admin dashboard."""

from datetime import datetime, timezone

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends

from app.deps import require_admin
from app.models.models import AutoSchool, ExamSchedule, Question, QuizSession, User

router = APIRouter(tags=["admin-dashboard"])

MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN',
               'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']


def _last_six_months():
    now = datetime.now(timezone.utc)
    slots = []
    for i in range(5, -1, -1):
        m = now.month - i
        y = now.year
        while m <= 0:
            m += 12
            y -= 1
        slots.append((y, m))
    return slots


async def _registrations_by_month(month_slots, extra_filters):
    year0, month0 = month_slots[0]
    range_start = datetime(year0, month0, 1, tzinfo=timezone.utc)
    candidates = await User.find(
        User.role == "candidate",
        User.created_at >= range_start,
        *extra_filters
    ).to_list()
    counts = {(y, m): 0 for y, m in month_slots}
    for c in candidates:
        if c.created_at:
            key = (c.created_at.year, c.created_at.month)
            if key in counts:
                counts[key] += 1
    return [counts[(y, m)] for y, m in month_slots]


@router.get("/dashboard")
async def dashboard(user: User = Depends(require_admin)):
    is_super = user.role == "super_admin"
    school_id = user.auto_school_id

    data: dict = {}
    month_slots = _last_six_months()
    month_labels = [MONTH_ABBR[m - 1] for _, m in month_slots]

    if is_super:
        data["questionCount"] = await Question.find(Question.is_active == True).count()

        # Recent candidates (latest 5)
        recent = await User.find(
            User.role == "candidate"
        ).sort(-User.id).limit(5).to_list()
        rc = []
        for c in recent:
            school_name = ""
            if c.auto_school_id:
                school = await AutoSchool.get(c.auto_school_id)
                school_name = school.name if school else ""
            rc.append({
                "id": str(c.id),
                "userName": c.name,
                "schoolName": school_name,
                "email": c.email,
                "profile_avatar_url": c.profile_avatar_url,
            })
        data["recentCandidates"] = rc
        data["registrationsByMonth"] = await _registrations_by_month(month_slots, [])
        data["registrationMonthLabels"] = month_labels

    else:
        # --- School admin stats ---
        school_name = ""
        if school_id:
            school = await AutoSchool.get(school_id)
            if school:
                school_name = school.name

        data["schoolName"] = school_name

        candidate_count = await User.find(
            User.auto_school_id == school_id, User.role == "candidate"
        ).count()
        data["candidateCount"] = candidate_count

        if school:
            data["schoolQuota"] = {
                "current_candidates": candidate_count,
                "max_candidates": school.max_candidates or 0,
            }

        # Quiz sessions for school candidates
        school_candidates = await User.find(
            User.auto_school_id == school_id, User.role == "candidate"
        ).to_list()
        candidate_ids = [c.id for c in school_candidates]
        if candidate_ids:
            data["quizSessionsCount"] = await QuizSession.find(
                {"user_id": {"$in": candidate_ids}, "status": "completed"}
            ).count()
        else:
            data["quizSessionsCount"] = 0

        # Recent candidates (latest 5)
        recent = await User.find(
            User.auto_school_id == school_id, User.role == "candidate"
        ).sort(-User.id).limit(5).to_list()
        data["recentCandidates"] = [
            {
                "id": str(c.id),
                "name": c.name,
                "email": c.email,
                "schoolName": school_name,
                "profile_avatar_url": c.profile_avatar_url,
            }
            for c in recent
        ]

        # Upcoming exams
        ex_rows = await ExamSchedule.find(
            ExamSchedule.auto_school_id == school_id,
            ExamSchedule.status == "scheduled",
            ExamSchedule.exam_date >= str(datetime.now(timezone.utc)),
        ).sort(+ExamSchedule.exam_date).limit(5).to_list()
        exam_hl = []
        for ex in ex_rows:
            cand = await User.get(ex.user_id)
            exam_hl.append({
                "id": str(cand.id) if cand else "",
                "userName": cand.name if cand else "",
                "profile_avatar_url": cand.profile_avatar_url if cand else None,
                "examDate": str(ex.exam_date),
                "note": ex.note,
            })
        data["upcomingExamHighlights"] = exam_hl
        data["registrationsByMonth"] = await _registrations_by_month(
            month_slots, [User.auto_school_id == school_id]
        )
        data["registrationMonthLabels"] = month_labels

    return data
