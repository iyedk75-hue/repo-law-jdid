"""Admin questions CRUD — Super Admin only (UC9). Uses QuestionOption relation."""

import json
import os
import uuid
from typing import Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Form, UploadFile, File, Query

from app.config import get_settings
from app.deps import require_super_admin
from app.pagination import DEFAULT_PAGE_SIZE
from app.models.models import Question, QuestionOption, User

router = APIRouter(prefix="/questions", tags=["admin-questions"])
settings = get_settings()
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


@router.get("/categories")
async def categories(user: User = Depends(require_super_admin)):
    """Return available chapters with their question counts."""
    pipeline = [
        {"$group": {"_id": "$category", "count": {"$sum": 1}}},
    ]
    cat_results = await Question.aggregate(pipeline).to_list()
    counts = {item["_id"]: item["count"] for item in cat_results}

    result = []
    for key, label in CATEGORY_LABELS.items():
        result.append({"key": key, "label": label, "count": counts.get(key, 0)})
    return {"categories": result}


@router.get("")
async def index(
    page: int = Query(1, ge=1),
    category: Optional[str] = Query(None),
    user: User = Depends(require_super_admin),
):
    filters = []
    if category:
        filters.append(Question.category == category)

    total = await Question.find(*filters).count()
    rows = await Question.find(*filters).sort(-Question.id).skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()

    return {
        "questions": {
            "data": [
                {"id": str(q.id), "category": q.category, "question_text": q.question_text,
                 "image_url": q.image_url, "is_active": q.is_active, "difficulty": q.difficulty,
                 "response_time_seconds": q.response_time_seconds}
                for q in rows
            ],
            "total": total, "last_page": max(1, -(-total // PER_PAGE)),
        }
    }


@router.post("")
async def create(
    question_text: str = Form(...), category: str = Form(...),
    correct_answer: str = Form(...), difficulty: str = Form("medium"),
    options: str = Form(...),  # JSON-stringified list of {option_id, text}
    response_time_seconds: Optional[int] = Form(None),
    image: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
    user: User = Depends(require_super_admin),
):
    parsed_options = json.loads(options)

    image_url = None
    if image and image.filename:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = os.path.splitext(image.filename)[1]
        filename = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(settings.UPLOAD_DIR, filename)
        content = await image.read()
        with open(path, "wb") as f:
            f.write(content)
        image_url = f"/uploads/{filename}"

    audio_url = None
    if audio and audio.filename:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = os.path.splitext(audio.filename)[1]
        filename = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(settings.UPLOAD_DIR, filename)
        content = await audio.read()
        with open(path, "wb") as f:
            f.write(content)
        audio_url = f"/uploads/{filename}"

    question = Question(
        question_text=question_text, category=category,
        correct_answer=correct_answer, difficulty=difficulty,
        response_time_seconds=response_time_seconds if response_time_seconds and response_time_seconds > 0 else None,
        image_url=image_url, audio_url=audio_url, is_active=True,
    )
    await question.insert()

    for opt in parsed_options:
        await QuestionOption(
            question_id=question.id, option_id=opt["option_id"], text=opt["text"]
        ).insert()

    return await _question_dict(question)


@router.get("/{question_id}/edit")
async def edit_form(question_id: str, user: User = Depends(require_super_admin)):
    question = await Question.get(PydanticObjectId(question_id))
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    return {"question": await _question_dict(question)}


@router.patch("/{question_id}")
async def update(
    question_id: str,
    question_text: Optional[str] = Form(None), category: Optional[str] = Form(None),
    correct_answer: Optional[str] = Form(None), difficulty: Optional[str] = Form(None),
    options: Optional[str] = Form(None),
    response_time_seconds: Optional[int] = Form(None),
    image: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
    remove_audio: Optional[str] = Form(None),
    user: User = Depends(require_super_admin),
):
    question = await Question.get(PydanticObjectId(question_id))
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")

    if question_text is not None:
        question.question_text = question_text
    if category is not None:
        question.category = category
    if correct_answer is not None:
        question.correct_answer = correct_answer
    if difficulty is not None:
        question.difficulty = difficulty
    if response_time_seconds is not None:
        question.response_time_seconds = response_time_seconds if response_time_seconds > 0 else None

    if options is not None:
        parsed = json.loads(options)
        # Delete old options
        old_opts = await QuestionOption.find(QuestionOption.question_id == question.id).to_list()
        for old_opt in old_opts:
            await old_opt.delete()
        # Insert new options
        for opt in parsed:
            await QuestionOption(
                question_id=question.id, option_id=opt["option_id"], text=opt["text"]
            ).insert()

    if image and image.filename:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = os.path.splitext(image.filename)[1]
        filename = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(settings.UPLOAD_DIR, filename)
        content = await image.read()
        with open(path, "wb") as f:
            f.write(content)
        question.image_url = f"/uploads/{filename}"

    if audio and audio.filename:
        os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
        ext = os.path.splitext(audio.filename)[1]
        filename = f"{uuid.uuid4().hex}{ext}"
        path = os.path.join(settings.UPLOAD_DIR, filename)
        content = await audio.read()
        with open(path, "wb") as f:
            f.write(content)
        question.audio_url = f"/uploads/{filename}"
    elif remove_audio == "1":
        question.audio_url = None

    await question.save()
    return await _question_dict(question)


@router.delete("/{question_id}", status_code=204)
async def delete(question_id: str, user: User = Depends(require_super_admin)):
    question = await Question.get(PydanticObjectId(question_id))
    if not question:
        raise HTTPException(status_code=404, detail="Question not found")
    # Delete associated options
    await QuestionOption.find(QuestionOption.question_id == question.id).delete()
    await question.delete()


async def _question_dict(q: Question) -> dict:
    opts = await QuestionOption.find(QuestionOption.question_id == q.id).to_list()
    return {
        "id": str(q.id), "question_text": q.question_text, "category": q.category,
        "image_url": q.image_url, "audio_url": q.audio_url, "correct_answer": q.correct_answer,
        "difficulty": q.difficulty, "is_active": q.is_active,
        "response_time_seconds": q.response_time_seconds,
        "options": [{"id": str(o.id), "option_id": o.option_id, "text": o.text} for o in opts],
    }
