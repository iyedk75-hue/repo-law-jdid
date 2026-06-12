"""Candidate dashboard, quiz state-machine and quiz history."""

import random
from datetime import datetime, timezone

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_candidate, is_eligible_for_driving, ensure_code_phase
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE, normalize_per_page
from app.models.models import (
    AppSettings,
    AutoSchool,
    Car,
    Course,
    DrivingSession,
    ExamSchedule,
    Question,
    QuestionOption,
    QuizAnswer,
    QuizSession,
    User,
)

router = APIRouter(prefix="/candidate", tags=["candidate"])
PER_PAGE = DEFAULT_PAGE_SIZE

CATEGORY_LABELS = {
    "ch1_signalisation": "Chapitre 1 - علامات واشارات الطريق",
    "ch2_arret_stationnement": "Chapitre 2 - الوقوف والتوقف",
    "ch3_croisement_depassement": "Chapitre 3 - المقاطعة والمجاوزة",
    "ch4_eclairage": "Chapitre 4 - إضاءة العربات",
    "ch5_regles_circulation": "Chapitre 5 - قواعد الجولان",
    "ch6_premiers_secours": "Chapitre 6 - الإسعافات الأولية",
    "ch6_priorite": "Chapitre 6 - الأولوية",
    "ch7_infractions_sanctions": "Chapitre 7 - المخالفات والعقوبات",
    "ch8_eco_conduite": "Chapitre 8 - Eco conduite",
    "ch9_entretien_vehicule": "Chapitre 9 - Entretien vehicule",
    "ch10_conditions_climatiques": "Chapitre 10 - Conditions climatiques",
}

def _question_filters(user: User):
    filters = [Question.is_active == True]
    return filters


async def _get_app_settings() -> AppSettings:
    doc = await AppSettings.find_one(AppSettings.key == "global")
    if not doc:
        doc = AppSettings(key="global")
        await doc.insert()
    return doc


# ─────────────────── Dashboard ───────────────────
@router.get("/dashboard")
async def dashboard(user: User = Depends(require_candidate)):
    quiz_count = await QuizSession.find(QuizSession.user_id == user.id).count()

    completed = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "completed"
    ).count()

    completed_sessions = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "completed"
    ).to_list()
    avg_score = 0.0
    if completed_sessions:
        avg_score = sum(s.score for s in completed_sessions) / len(completed_sessions)

    # ── Per-chapter stats (each chapter + final exam) ──
    def _build_stats(sessions):
        if not sessions:
            return {"count": 0, "avgScore": 0, "lastScore": None}
        avg = round(sum(s.score for s in sessions) / len(sessions), 1)
        latest = max(sessions, key=lambda s: s.completed_at or s.started_at)
        return {"count": len(sessions), "avgScore": avg, "lastScore": latest.score}

    per_chapter_stats = []
    for cat_key, cat_label in CATEGORY_LABELS.items():
        cat_sessions = [s for s in completed_sessions if getattr(s, 'question_category', '') == cat_key]
        stats = _build_stats(cat_sessions)
        stats["key"] = cat_key
        stats["label"] = cat_label
        per_chapter_stats.append(stats)

    final_sessions = [s for s in completed_sessions if getattr(s, 'question_category', '') == 'final_exam']
    final_stats = _build_stats(final_sessions)

    course_filters = [Course.is_active == True]
    if user.auto_school_id:
        course_filters.append(
            {"$or": [{"auto_school_id": user.auto_school_id}, {"auto_school_id": None}]}
        )
    else:
        course_filters.append(Course.auto_school_id == None)  # noqa: E711
    course_count = await Course.find(*course_filters).count()

    next_exam = None
    exam_rows = await ExamSchedule.find(
        ExamSchedule.user_id == user.id,
        ExamSchedule.status == "scheduled",
    ).sort(+ExamSchedule.exam_date).limit(1).to_list()
    if exam_rows:
        ex = exam_rows[0]
        next_exam = {"id": str(ex.id), "exam_date": str(ex.exam_date), "note": ex.note}

    # Next upcoming driving lesson (gated by account type — see is_eligible_for_driving).
    next_driving_session = None
    if is_eligible_for_driving(user):
        today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
        ds_rows = await DrivingSession.find(
            DrivingSession.user_id == user.id,
            DrivingSession.status == "scheduled",
            DrivingSession.date >= today,
        ).sort(+DrivingSession.date, +DrivingSession.start_min).limit(1).to_list()
        if ds_rows:
            ds = ds_rows[0]
            car = await Car.get(ds.car_id)
            next_driving_session = {
                "id": str(ds.id),
                "date": ds.date,
                "start_min": ds.start_min,
                "end_min": ds.end_min,
                "car_name": car.name if car else "",
            }

    # School the candidate belongs to (shown on the candidate dashboard).
    school_name = ""
    if user.auto_school_id:
        school = await AutoSchool.get(user.auto_school_id)
        school_name = school.name if school else ""

    # Access is granted when the super admin has activated the account (status = active)
    can_access_learning = user.status == "active"

    has_questions = await Question.find(Question.is_active == True).count() > 0

    # Most recent completed quiz session
    last_quiz_session = None
    if completed_sessions:
        latest = max(completed_sessions, key=lambda s: s.completed_at or s.started_at)
        last_quiz_session = {
            "score": latest.score,
            "total_questions": latest.total_questions,
            "completed_at": utc_iso(latest.completed_at) or None,
        }

    return {
        "schoolName": school_name,
        "quizSessions": quiz_count,
        "completedQuizzes": completed,
        "averageScore": round(float(avg_score), 1) if avg_score else 0,
        "coursesAvailable": course_count,
        "nextExam": next_exam,
        "nextDrivingSession": next_driving_session,
        "canAccessLearning": can_access_learning,
        "hasQuestions": has_questions,
        "lastQuiz": last_quiz_session,
        "perChapterStats": per_chapter_stats,
        "finalExamStats": final_stats,
    }


# ─────────────────── Quiz: state endpoint (GET) ───────────────────
@router.get("/quiz")
async def quiz_state(chapter: str = "",
                     user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    ensure_code_phase(user)
    # 1. Check for in-progress session
    in_progress = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "in_progress"
    ).sort(-QuizSession.id).limit(1).to_list()
    in_progress = in_progress[0] if in_progress else None

    if in_progress:
        return await _build_active_response(in_progress)

    # 2. Check for just-completed session (most recent)
    last_completed_list = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "completed"
    ).sort(-QuizSession.completed_at).limit(1).to_list()
    last_completed = last_completed_list[0] if last_completed_list else None

    if last_completed and chapter and last_completed.question_category == chapter:
        correct = await QuizAnswer.find(
            QuizAnswer.quiz_session_id == last_completed.id, QuizAnswer.is_correct == True
        ).count()
        return {
            "completedSession": {
                "chapter": last_completed.question_category,
                "score": correct,
                "total": last_completed.total_questions,
            },
            "selectedChapter": chapter,
        }

    # 3. Return available chapters
    return await _build_chapters_response(user, chapter)


async def _build_chapters_response(user: User, selected_chapter: str):
    settings = await _get_app_settings()
    timer_seconds = settings.quiz_timer_minutes * 60 + settings.quiz_timer_seconds

    # Get all active questions grouped by category using aggregation
    pipeline = [
        {"$match": {"is_active": True}},
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
    ]
    cat_results = await Question.aggregate(pipeline).to_list()

    available = {}
    total_all_questions = 0
    for item in cat_results:
        cat = item["_id"]
        count = item["count"]
        total_all_questions += count

        # Get user stats for this category
        user_sessions = await QuizSession.find(
            QuizSession.user_id == user.id,
            QuizSession.question_category == cat,
            QuizSession.status == "completed",
        ).to_list()
        attempts = len(user_sessions)
        avg_pct = None
        if user_sessions:
            avg_pct = round(sum(s.score for s in user_sessions) / len(user_sessions), 1)

        # Sample question text
        sample_q = await Question.find_one(Question.category == cat, Question.is_active == True)
        sample = sample_q.question_text if sample_q else None

        available[cat] = {
            "label": CATEGORY_LABELS.get(cat, cat),
            "count": count,
            "attempts": attempts,
            "average_percentage": avg_pct,
            "sample_question": sample,
            "visual": None,
            "cover_image_url": None,
            "related_course_url": None,
        }

    # Add virtual "final_exam" chapter
    if total_all_questions > 0:
        final_sessions = await QuizSession.find(
            QuizSession.user_id == user.id,
            QuizSession.question_category == "final_exam",
            QuizSession.status == "completed",
        ).to_list()
        final_attempts = len(final_sessions)
        final_avg = None
        if final_sessions:
            final_avg = round(sum(s.score for s in final_sessions) / len(final_sessions), 1)

        # Final exam is locked until the candidate has completed at least one
        # serie in every chapter that has questions.
        incomplete_chapters = [k for k, v in available.items() if v["attempts"] == 0]
        final_locked = len(incomplete_chapters) > 0

        available["final_exam"] = {
            "label": "الامتحان النهائي",
            "count": min(settings.final_exam_question_count, total_all_questions),
            "attempts": final_attempts,
            "average_percentage": final_avg,
            "sample_question": None,
            "visual": None,
            "cover_image_url": None,
            "related_course_url": None,
            "is_final_exam": True,
            "locked": final_locked,
            "required_chapters": len(available),
            "remaining_chapters": len(incomplete_chapters),
        }

    final_exam_item = available.pop("final_exam", None)
    order_map = {key: index for index, key in enumerate(CATEGORY_LABELS.keys(), start=1)}
    chapters_list = [{"key": key, **value} for key, value in available.items()]
    chapters_list.sort(key=lambda item: (order_map.get(item["key"], 10_000), item["key"]))
    total = len(chapters_list)
    all_available = {item["key"]: {k: v for k, v in item.items() if k != "key"} for item in chapters_list}
    if final_exam_item:
        all_available["final_exam"] = final_exam_item

    return {
        "availableChapters": all_available,
        "chapters": {
            "total": total,
            "page": 1,
            "per_page": total,
            "last_page": 1,
        },
        "selectedChapter": selected_chapter,
        "timer_seconds": timer_seconds if timer_seconds > 0 else None,
    }


async def _build_active_response(session: QuizSession):
    # Count answered questions
    answered_count = await QuizAnswer.find(QuizAnswer.quiz_session_id == session.id).count()
    correct_count = await QuizAnswer.find(
        QuizAnswer.quiz_session_id == session.id, QuizAnswer.is_correct == True
    ).count()

    # Get IDs of already-answered questions
    answered_answers = await QuizAnswer.find(
        QuizAnswer.quiz_session_id == session.id
    ).to_list()
    answered_ids = [a.question_id for a in answered_answers]

    # Pick next unanswered question from the pool
    filters = [Question.is_active == True]
    if session.question_category and session.question_category != "final_exam":
        filters.append(Question.category == session.question_category)
    if answered_ids:
        filters.append({"_id": {"$nin": answered_ids}})

    next_q = await Question.find(*filters).limit(1).to_list()
    next_q = next_q[0] if next_q else None

    if not next_q:
        # No more questions — auto-complete
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
        session.score = (correct_count / session.total_questions * 100) if session.total_questions else 0
        await session.save()
        return {
            "completedSession": {
                "chapter": session.question_category,
                "score": correct_count,
                "total": session.total_questions,
            },
            "selectedChapter": session.question_category or "",
        }

    # Get options for the question
    options = await QuestionOption.find(QuestionOption.question_id == next_q.id).to_list()

    chapter_label = "الامتحان النهائي" if session.question_category == "final_exam" else CATEGORY_LABELS.get(session.question_category or "", session.question_category or "")

    return {
        "session": {
            "id": str(session.id),
            "question_category": session.question_category,
            "chapter_label": chapter_label,
            "started_at": utc_iso(session.started_at) or None,
        },
        "question": {
            "id": str(next_q.id),
            "question_text": next_q.question_text,
            "image_url": next_q.image_url,
            "audio_url": next_q.audio_url,
            "options": [{"option_id": o.option_id, "text": o.text} for o in options],
            "response_time_seconds": next_q.response_time_seconds or 30,
        },
        "progress": {
            "answered": answered_count,
            "total": session.total_questions,
            "score": correct_count,
        },
        "quizResult": None,
    }


# ─────────────────── Quiz: start ───────────────────
@router.post("/quiz/start")
async def quiz_start(body: dict, user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    ensure_code_phase(user)
    chapter = body.get("chapter", "")

    # The final exam is gated: every chapter with questions must have at least
    # one completed serie first.
    if chapter == "final_exam":
        cat_rows = await Question.aggregate(
            [{"$match": {"is_active": True}}, {"$group": {"_id": "$category"}}]
        ).to_list()
        for row in cat_rows:
            done = await QuizSession.find(
                QuizSession.user_id == user.id,
                QuizSession.question_category == row["_id"],
                QuizSession.status == "completed",
            ).count()
            if done == 0:
                raise HTTPException(status_code=403, detail="final_exam_locked")

    existing = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "in_progress"
    ).to_list()
    for s in existing:
        s.status = "completed"
        s.completed_at = datetime.now(timezone.utc)
        await s.save()

    filters = [Question.is_active == True]
    if chapter and chapter != "final_exam":
        filters.append(Question.category == chapter)

    questions = await Question.find(*filters).to_list()
    if not questions:
        raise HTTPException(status_code=404, detail="No questions found for this category")

    if chapter == "final_exam":
        app_settings = await _get_app_settings()
        count = min(app_settings.final_exam_question_count, len(questions))
    else:
        count = min(40, len(questions))

    selected = random.sample(questions, count)

    session = QuizSession(
        user_id=user.id,
        difficulty=body.get("difficulty"),
        question_category=chapter or None,
        total_questions=len(selected),
        status="in_progress",
        started_at=datetime.now(timezone.utc),
    )
    await session.insert()

    return await _build_active_response(session)


# ─────────────────── Quiz: submit answer ───────────────────
@router.post("/quiz/cancel")
async def quiz_cancel(user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    ensure_code_phase(user)

    active_list = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "in_progress"
    ).sort(-QuizSession.id).limit(1).to_list()
    session = active_list[0] if active_list else None
    if not session:
        raise HTTPException(status_code=404, detail="No active quiz session")

    answered_count = await QuizAnswer.find(QuizAnswer.quiz_session_id == session.id).count()
    if answered_count > 0:
        raise HTTPException(status_code=409, detail="Quiz can only be cancelled on the first question")

    await QuizAnswer.find(QuizAnswer.quiz_session_id == session.id).delete()
    selected_chapter = session.question_category or ""
    await session.delete()

    return await _build_chapters_response(user, selected_chapter)


@router.post("/quiz/submit")
async def quiz_submit(body: dict, user: User = Depends(require_candidate)):
    timeout_no_answer = "__timeout_no_answer__"

    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    ensure_code_phase(user)
    question_id = body.get("question_id")
    selected_option = body.get("selected_option")

    if not question_id:
        raise HTTPException(status_code=422, detail={"errors": {"selected_option": ["Answer required"]}})

    if not selected_option:
        raise HTTPException(status_code=422, detail={"errors": {"selected_option": ["Answer required"]}})

    # Find the active session
    active_list = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "in_progress"
    ).sort(-QuizSession.id).limit(1).to_list()
    session = active_list[0] if active_list else None
    if not session:
        raise HTTPException(status_code=404, detail="No active quiz session")

    qid = PydanticObjectId(question_id)

    # Check if already answered
    existing_answer = await QuizAnswer.find_one(
        QuizAnswer.quiz_session_id == session.id,
        QuizAnswer.question_id == qid,
    )
    if existing_answer:
        raise HTTPException(status_code=400, detail="Question already answered")

    # Look up the question
    question = await Question.get(qid)
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    is_correct = selected_option != timeout_no_answer and question.correct_answer == selected_option

    # Save answer
    await QuizAnswer(
        quiz_session_id=session.id,
        question_id=qid,
        selected_option=selected_option,
        is_correct=is_correct,
    ).insert()

    # Count progress
    answered_count = await QuizAnswer.find(QuizAnswer.quiz_session_id == session.id).count()
    correct_count = await QuizAnswer.find(
        QuizAnswer.quiz_session_id == session.id, QuizAnswer.is_correct == True
    ).count()

    quiz_result = {
        "is_correct": is_correct,
        "selected_option": selected_option,
        "correct_answer": question.correct_answer,
        "explanation": None,
    }

    # Check if quiz is done
    if answered_count >= session.total_questions:
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
        session.score = (correct_count / session.total_questions * 100) if session.total_questions else 0
        await session.save()
        return {
            "completedSession": {
                "chapter": session.question_category,
                "score": correct_count,
                "total": session.total_questions,
            },
            "progress": {
                "answered": answered_count,
                "total": session.total_questions,
                "score": correct_count,
            },
            "quizResult": quiz_result,
            "selectedChapter": session.question_category or "",
        }

    # Return next question
    answered_answers = await QuizAnswer.find(
        QuizAnswer.quiz_session_id == session.id
    ).to_list()
    answered_ids = [a.question_id for a in answered_answers]

    filters = [Question.is_active == True]
    if session.question_category and session.question_category != "final_exam":
        filters.append(Question.category == session.question_category)
    if answered_ids:
        filters.append({"_id": {"$nin": answered_ids}})

    next_q_list = await Question.find(*filters).limit(1).to_list()
    next_q = next_q_list[0] if next_q_list else None

    if not next_q:
        session.status = "completed"
        session.completed_at = datetime.now(timezone.utc)
        session.score = (correct_count / session.total_questions * 100) if session.total_questions else 0
        await session.save()
        return {
            "completedSession": {
                "chapter": session.question_category,
                "score": correct_count,
                "total": session.total_questions,
            },
            "progress": {
                "answered": answered_count,
                "total": session.total_questions,
                "score": correct_count,
            },
            "quizResult": quiz_result,
            "selectedChapter": session.question_category or "",
        }

    options = await QuestionOption.find(QuestionOption.question_id == next_q.id).to_list()

    submit_chapter_label = "الامتحان النهائي" if session.question_category == "final_exam" else CATEGORY_LABELS.get(session.question_category or "", session.question_category or "")

    return {
        "session": {
            "id": str(session.id),
            "question_category": session.question_category,
            "chapter_label": submit_chapter_label,
            "started_at": utc_iso(session.started_at) or None,
        },
        "question": {
            "id": str(next_q.id),
            "question_text": next_q.question_text,
            "image_url": next_q.image_url,
            "audio_url": next_q.audio_url,
            "options": [{"option_id": o.option_id, "text": o.text} for o in options],
            "response_time_seconds": next_q.response_time_seconds or 30,
        },
        "progress": {
            "answered": answered_count,
            "total": session.total_questions,
            "score": correct_count,
        },
        "quizResult": quiz_result,
    }


# ─────────────────── Quiz history ───────────────────
@router.get("/quiz/history")
async def quiz_history(page: int = Query(1, ge=1),
                       per_page: int = Query(PER_PAGE, ge=1, le=50),
                       user: User = Depends(require_candidate)):
    ensure_code_phase(user)
    per_page = normalize_per_page(per_page)
    total = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "completed"
    ).count()
    rows = await QuizSession.find(
        QuizSession.user_id == user.id, QuizSession.status == "completed"
    ).sort(-QuizSession.completed_at).skip((page - 1) * per_page).limit(per_page).to_list()

    sessions_data = []
    for s in rows:
        correct = await QuizAnswer.find(
            QuizAnswer.quiz_session_id == s.id, QuizAnswer.is_correct == True
        ).count()
        sessions_data.append({
            "id": str(s.id),
            "question_category": s.question_category,
            "chapter_label": "الامتحان النهائي" if s.question_category == "final_exam" else CATEGORY_LABELS.get(s.question_category or "", s.question_category or ""),
            "score": correct,
            "total_questions": s.total_questions,
            "status": s.status,
            "started_at": utc_iso(s.started_at) or None,
            "completed_at": utc_iso(s.completed_at) or None,
        })

    # Per-category stats via aggregation
    pipeline = [
        {"$match": {
            "user_id": user.id,
            "status": "completed",
            "question_category": {"$ne": None},
        }},
        {"$group": {
            "_id": "$question_category",
            "attempts": {"$sum": 1},
            "total_q": {"$sum": "$total_questions"},
            "avg_score": {"$avg": "$score"},
        }},
    ]
    cat_rows = await QuizSession.aggregate(pipeline).to_list()

    chapter_stats = []
    best_chapter = None
    weakest_chapter = None
    for item in cat_rows:
        cat = item["_id"]
        attempts = item["attempts"]
        total_q = item["total_q"] or 0
        avg_score_val = item["avg_score"]
        pct = round(float(avg_score_val), 1) if avg_score_val else 0

        stat = {
            "label": "الامتحان النهائي" if cat == "final_exam" else CATEGORY_LABELS.get(cat or "", cat or ""),
            "key": cat,
            "percentage": pct,
            "score": int(total_q * pct / 100) if total_q else 0,
            "total_questions": int(total_q),
            "attempts": attempts,
        }
        chapter_stats.append(stat)

        if best_chapter is None or pct > best_chapter["percentage"]:
            best_chapter = {**stat, "visual": None}
        if weakest_chapter is None or pct < weakest_chapter["percentage"]:
            weakest_chapter = {**stat, "related_course_url": None}

    if best_chapter and weakest_chapter and best_chapter["key"] == weakest_chapter["key"]:
        weakest_chapter = None

    return {
        "sessions": {
            "data": sessions_data,
            "total": total,
            "last_page": max(1, -(-total // per_page)),
        },
        "bestChapter": best_chapter,
        "weakestChapter": weakest_chapter,
        "chapterStats": chapter_stats,
    }


# ─────────────────── Driving sessions agenda (conduite phase) ───────────────────
@router.get("/driving-sessions")
async def driving_sessions(user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    if not is_eligible_for_driving(user):
        raise HTTPException(status_code=403, detail="driving_not_available")

    rows = await DrivingSession.find(
        DrivingSession.user_id == user.id,
    ).sort(+DrivingSession.date, +DrivingSession.start_min).to_list()

    # Resolve car names once
    car_ids = {r.car_id for r in rows}
    cars = {c.id: c.name for c in [await Car.get(cid) for cid in car_ids] if c}

    return {
        "today": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "sessions": [
            {
                "id": str(s.id),
                "date": s.date,
                "start_min": s.start_min,
                "end_min": s.end_min,
                "status": s.status,
                "note": s.note,
                "car_name": cars.get(s.car_id, ""),
            }
            for s in rows
        ],
    }
