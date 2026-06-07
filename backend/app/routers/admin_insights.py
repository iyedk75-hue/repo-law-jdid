"""Admin insights — aggregations powering the dashboard charts (P2).

Role-scoped: school admins see their auto-school; super admins see everything.
All computed in Python from already-modelled collections (no new storage).
"""

from collections import defaultdict
from datetime import datetime, timezone

from fastapi import APIRouter, Depends

from app.deps import require_admin
from app.models.models import ExamSchedule, QuizSession, User
from app.routers.candidate import CATEGORY_LABELS

router = APIRouter(tags=["admin-insights"])

MONTH_ABBR = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
READINESS_BUCKETS = [("<50", 0, 50), ("50–70", 50, 70), ("70–85", 70, 85), ("85+", 85, 1000)]


def _last_six_months():
    now = datetime.now(timezone.utc)
    slots = []
    for i in range(5, -1, -1):
        m, y = now.month - i, now.year
        while m <= 0:
            m += 12
            y -= 1
        slots.append((y, m))
    return slots


def _month_key(dt: datetime) -> tuple[int, int]:
    return (dt.year, dt.month)


def _delta(series: list[float]):
    """Month-over-month relative change; None if no usable baseline."""
    if len(series) < 2:
        return None
    prev, last = series[-2], series[-1]
    if prev <= 0:
        return None
    return (last - prev) / prev


@router.get("/insights")
async def insights(user: User = Depends(require_admin)):
    is_super = user.role == "super_admin"
    school_id = user.auto_school_id

    cand_filter = [User.role == "candidate"]
    if not is_super:
        cand_filter.append(User.auto_school_id == school_id)
    candidates = await User.find(*cand_filter).to_list()
    cand_ids = [c.id for c in candidates]
    cand_by_id = {c.id: c for c in candidates}

    sessions = []
    if cand_ids:
        sessions = await QuizSession.find(
            {"user_id": {"$in": cand_ids}, "status": "completed"}
        ).to_list()

    exam_filter = []
    if not is_super:
        exam_filter.append(ExamSchedule.auto_school_id == school_id)
    exams = await ExamSchedule.find(*exam_filter).to_list()

    slots = _last_six_months()
    labels = [MONTH_ABBR[m - 1] for _, m in slots]
    slot_index = {slot: i for i, slot in enumerate(slots)}

    # ── 1. Score distribution (bins of 10) ──
    bins = [0] * 10
    for s in sessions:
        bins[min(9, max(0, int((s.score or 0) // 10)))] += 1
    distribution = [{"bucket": f"{i * 10}", "count": bins[i]} for i in range(10)]

    # ── 2. Per-chapter average (worst first) ──
    by_chapter: dict[str, list[float]] = defaultdict(list)
    for s in sessions:
        if s.question_category:
            by_chapter[s.question_category].append(s.score or 0)
    chapters = [
        {"key": k, "label": CATEGORY_LABELS.get(k, k), "avg": round(sum(v) / len(v) / 100, 4), "attempts": len(v)}
        for k, v in by_chapter.items()
    ]
    chapters.sort(key=lambda c: c["avg"])

    # ── per-candidate average (drives readiness + at-risk) ──
    by_cand: dict[object, list[float]] = defaultdict(list)
    for s in sessions:
        by_cand[s.user_id].append(s.score or 0)
    avg_by_cand = {uid: sum(v) / len(v) for uid, v in by_cand.items()}

    # ── 3. Pass-rate vs readiness (decided exams bucketed by candidate avg) ──
    pf = {name: {"passed": 0, "failed": 0} for name, _, _ in READINESS_BUCKETS}
    for e in exams:
        if e.status not in ("passed", "failed"):
            continue
        a = avg_by_cand.get(e.user_id)
        if a is None:
            continue
        for name, lo, hi in READINESS_BUCKETS:
            if lo <= a < hi:
                pf[name][e.status] += 1
                break
    pass_readiness = [{"bucket": name, "passed": pf[name]["passed"], "failed": pf[name]["failed"]} for name, _, _ in READINESS_BUCKETS]

    # ── 4. Throughput by month: registrations / exams scheduled / exams passed ──
    reg = [0] * 6
    for c in candidates:
        if c.created_at and (idx := slot_index.get(_month_key(c.created_at))) is not None:
            reg[idx] += 1
    sched = [0] * 6
    passed_m = [0] * 6
    for e in exams:
        try:
            y, m = int(e.exam_date[:4]), int(e.exam_date[5:7])
        except (ValueError, TypeError, IndexError):
            continue
        idx = slot_index.get((y, m))
        if idx is None:
            continue
        sched[idx] += 1
        if e.status == "passed":
            passed_m[idx] += 1
    throughput = [
        {"period": labels[i], "registrations": reg[i], "scheduled": sched[i], "passed": passed_m[i]}
        for i in range(6)
    ]

    # ── 5. Monthly completed-quiz counts + avg score (for KPI sparklines) ──
    quizzes_m = [0] * 6
    score_sum_m = [0.0] * 6
    score_cnt_m = [0] * 6
    for s in sessions:
        when = s.completed_at or s.started_at
        if not when:
            continue
        idx = slot_index.get(_month_key(when))
        if idx is None:
            continue
        quizzes_m[idx] += 1
        score_sum_m[idx] += (s.score or 0)
        score_cnt_m[idx] += 1
    avg_score_m = [round((score_sum_m[i] / score_cnt_m[i]) / 100, 4) if score_cnt_m[i] else 0 for i in range(6)]

    overall_avg = round((sum(s.score or 0 for s in sessions) / len(sessions)) / 100, 4) if sessions else 0
    total_passed = sum(1 for e in exams if e.status == "passed")
    passed_cum, run = [], 0
    for v in passed_m:
        run += v
        passed_cum.append(run)
    reg_cum, run = [], 0
    for v in reg:
        run += v
        reg_cum.append(run)

    kpis = {
        "candidates": {"value": len(candidates), "series": reg_cum, "delta": _delta(reg)},
        "completed_quizzes": {"value": len(sessions), "series": quizzes_m, "delta": _delta([float(x) for x in quizzes_m])},
        "exams_passed": {"value": total_passed, "series": passed_cum, "delta": _delta([float(x) for x in passed_m])},
        "avg_score": {"value": overall_avg, "series": avg_score_m, "delta": _delta(avg_score_m)},
    }

    # ── 6. At-risk candidates (lowest avg, with next scheduled exam) ──
    next_exam: dict[object, str] = {}
    for e in exams:
        if e.status == "scheduled" and e.exam_date:
            cur = next_exam.get(e.user_id)
            if cur is None or e.exam_date < cur:
                next_exam[e.user_id] = e.exam_date
    ranked = sorted(avg_by_cand.items(), key=lambda kv: kv[1])[:6]
    at_risk = []
    for uid, a in ranked:
        c = cand_by_id.get(uid)
        if not c:
            continue
        at_risk.append({
            "id": str(uid),
            "name": c.name,
            "avg": round(a / 100, 4),
            "next_exam": next_exam.get(uid),
        })

    return {
        "month_labels": labels,
        "kpis": kpis,
        "distribution": distribution,
        "chapters": chapters,
        "pass_readiness": pass_readiness,
        "throughput": throughput,
        "at_risk": at_risk,
    }
