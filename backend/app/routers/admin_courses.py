"""Admin courses CRUD — super_admin manages courses + resources."""

import os
import uuid
from typing import Optional

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile

from app.deps import require_super_admin
from app.datetime_utils import utc_iso
from app.pagination import DEFAULT_PAGE_SIZE, normalize_per_page
from app.models.models import Course, CourseResource, User

router = APIRouter(prefix="/courses", tags=["admin-courses"])
PER_PAGE = DEFAULT_PAGE_SIZE
UPLOAD_DIR = os.path.join(os.path.dirname(__file__), "..", "..", "uploads", "courses")
os.makedirs(UPLOAD_DIR, exist_ok=True)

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

# ── Upload limits ──
MAX_IMAGE_SIZE = 5 * 1024 * 1024        # 5 MB
MAX_AUDIO_SIZE = 50 * 1024 * 1024       # 50 MB
MAX_VIDEO_SIZE = 500 * 1024 * 1024      # 500 MB
MAX_PDF_SIZE = 20 * 1024 * 1024         # 20 MB
MAX_RESOURCE_SIZE = 500 * 1024 * 1024   # 500 MB (general fallback)

ALLOWED_IMAGE_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".gif"}
ALLOWED_AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".m4a", ".aac", ".flac"}
ALLOWED_VIDEO_EXTS = {".mp4", ".webm", ".mov", ".avi", ".mkv"}
ALLOWED_PDF_EXTS = {".pdf"}
ALLOWED_RESOURCE_EXTS = ALLOWED_AUDIO_EXTS | ALLOWED_VIDEO_EXTS | ALLOWED_PDF_EXTS


def _validate_upload(upload: UploadFile, content: bytes, kind: str):
    """Validate file size and extension based on kind (image|audio|video|resource)."""
    ext = os.path.splitext(upload.filename or "")[1].lower()
    size = len(content)

    if kind == "image":
        if ext not in ALLOWED_IMAGE_EXTS:
            raise HTTPException(status_code=422, detail=f"Image type '{ext}' not allowed. Allowed: {', '.join(sorted(ALLOWED_IMAGE_EXTS))}")
        if size > MAX_IMAGE_SIZE:
            raise HTTPException(status_code=422, detail=f"Image too large ({size // (1024*1024)} MB). Max: {MAX_IMAGE_SIZE // (1024*1024)} MB")
    elif kind == "audio":
        if ext not in ALLOWED_AUDIO_EXTS:
            raise HTTPException(status_code=422, detail=f"Audio type '{ext}' not allowed. Allowed: {', '.join(sorted(ALLOWED_AUDIO_EXTS))}")
        if size > MAX_AUDIO_SIZE:
            raise HTTPException(status_code=422, detail=f"Audio too large ({size // (1024*1024)} MB). Max: {MAX_AUDIO_SIZE // (1024*1024)} MB")
    elif kind == "video":
        if ext not in ALLOWED_VIDEO_EXTS:
            raise HTTPException(status_code=422, detail=f"Video type '{ext}' not allowed. Allowed: {', '.join(sorted(ALLOWED_VIDEO_EXTS))}")
        if size > MAX_VIDEO_SIZE:
            raise HTTPException(status_code=422, detail=f"Video too large ({size // (1024*1024)} MB). Max: {MAX_VIDEO_SIZE // (1024*1024)} MB")
    elif kind == "resource":
        if ext not in ALLOWED_RESOURCE_EXTS:
            raise HTTPException(status_code=422, detail=f"File type '{ext}' not allowed. Allowed: {', '.join(sorted(ALLOWED_RESOURCE_EXTS))}")
        if size > MAX_RESOURCE_SIZE:
            raise HTTPException(status_code=422, detail=f"File too large ({size // (1024*1024)} MB). Max: {MAX_RESOURCE_SIZE // (1024*1024)} MB")


async def _save_file(upload: UploadFile, subfolder: str, kind: str = "resource") -> str:
    content = await upload.read()
    _validate_upload(upload, content, kind)
    dest = os.path.join(UPLOAD_DIR, subfolder)
    os.makedirs(dest, exist_ok=True)
    ext = os.path.splitext(upload.filename or "")[1]
    name = f"{uuid.uuid4().hex}{ext}"
    path = os.path.join(dest, name)
    with open(path, "wb") as f:
        f.write(content)
    return f"/uploads/courses/{subfolder}/{name}"


def _course_dict(c: Course):
    return {
        "id": str(c.id),
        "title": c.title,
        "title_ar": c.title_ar,
        "title_fr": c.title_fr,
        "description": c.description,
        "description_ar": c.description_ar,
        "description_fr": c.description_fr,
        "category": c.category,
        "cover_url": c.cover_url,
        "audio_path": c.audio_path,
        "has_audio": bool(c.audio_path),
        "duration_minutes": c.duration_minutes,
        "is_active": c.is_active,
        "created_at": utc_iso(c.created_at) or None,
    }


def _resource_dict(r: CourseResource):
    return {
        "id": str(r.id),
        "resource_type": r.resource_type,
        "title": r.title,
        "file_path": r.file_path,
        "file_mime": r.file_mime,
        "is_active": r.is_active,
    }


# ─────────────────── Course CRUD ───────────────────


@router.get("")
async def index(
    page: int = Query(1, ge=1),
    per_page: int = Query(PER_PAGE, ge=1, le=50),
    category: Optional[str] = None,
    user: User = Depends(require_super_admin),
):
    per_page = normalize_per_page(per_page)
    filters = []
    if category:
        filters.append(Course.category == category)
    total = await Course.find(*filters).count()
    rows = await Course.find(*filters).sort(-Course.id).skip((page - 1) * per_page).limit(per_page).to_list()

    return {
        "courses": {
            "data": [_course_dict(c) for c in rows],
            "total": total,
            "last_page": max(1, -(-total // per_page)),
        },
        "categoryLabels": CATEGORY_LABELS,
    }


@router.get("/create")
async def create_form(user: User = Depends(require_super_admin)):
    return {"categoryLabels": CATEGORY_LABELS}


@router.post("")
async def create(
    title: str = Form(""),
    title_ar: str = Form(""),
    title_fr: str = Form(""),
    description: str = Form(""),
    description_ar: str = Form(""),
    description_fr: str = Form(""),
    category: str = Form(""),
    duration_minutes: Optional[int] = Form(None),
    is_active: bool = Form(True),
    cover: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
    user: User = Depends(require_super_admin),
):
    cover_url = None
    if cover and cover.filename:
        cover_url = await _save_file(cover, "covers", kind="image")

    audio_path = None
    if audio and audio.filename:
        audio_path = await _save_file(audio, "audio", kind="audio")

    course = Course(
        title=title,
        title_ar=title_ar,
        title_fr=title_fr,
        description=description,
        description_ar=description_ar,
        description_fr=description_fr,
        category=category,
        duration_minutes=duration_minutes,
        is_active=is_active,
        cover_url=cover_url,
        audio_path=audio_path,
    )
    await course.insert()
    return _course_dict(course)


@router.get("/{course_id}/edit")
async def edit_form(
    course_id: str,
    user: User = Depends(require_super_admin),
):
    course = await Course.get(PydanticObjectId(course_id))
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    resources = await CourseResource.find(CourseResource.course_id == course.id).to_list()
    return {
        "course": _course_dict(course),
        "resources": [_resource_dict(r) for r in resources],
        "categoryLabels": CATEGORY_LABELS,
    }


@router.patch("/{course_id}")
async def update(
    course_id: str,
    title: Optional[str] = Form(None),
    title_ar: Optional[str] = Form(None),
    title_fr: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    description_ar: Optional[str] = Form(None),
    description_fr: Optional[str] = Form(None),
    category: Optional[str] = Form(None),
    duration_minutes: Optional[int] = Form(None),
    is_active: Optional[bool] = Form(None),
    cover: Optional[UploadFile] = File(None),
    audio: Optional[UploadFile] = File(None),
    user: User = Depends(require_super_admin),
):
    course = await Course.get(PydanticObjectId(course_id))
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    if title is not None:
        course.title = title
    if title_ar is not None:
        course.title_ar = title_ar
    if title_fr is not None:
        course.title_fr = title_fr
    if description is not None:
        course.description = description
    if description_ar is not None:
        course.description_ar = description_ar
    if description_fr is not None:
        course.description_fr = description_fr
    if category is not None:
        course.category = category
    if duration_minutes is not None:
        course.duration_minutes = duration_minutes
    if is_active is not None:
        course.is_active = is_active

    if cover and cover.filename:
        course.cover_url = await _save_file(cover, "covers", kind="image")
    if audio and audio.filename:
        course.audio_path = await _save_file(audio, "audio", kind="audio")

    await course.save()
    return _course_dict(course)


@router.delete("/{course_id}", status_code=204)
async def delete(
    course_id: str,
    user: User = Depends(require_super_admin),
):
    course = await Course.get(PydanticObjectId(course_id))
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")
    # Delete associated resources
    await CourseResource.find(CourseResource.course_id == course.id).delete()
    await course.delete()


# ─────────────────── Course Resources ───────────────────


@router.post("/{course_id}/resources")
async def add_resource(
    course_id: str,
    title: str = Form(""),
    resource_type: str = Form("pdf"),
    file: Optional[UploadFile] = File(None),
    user: User = Depends(require_super_admin),
):
    course = await Course.get(PydanticObjectId(course_id))
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    file_path = None
    file_mime = None
    if file and file.filename:
        file_path = await _save_file(file, "resources", kind=resource_type)
        file_mime = file.content_type

    resource = CourseResource(
        course_id=course.id,
        title=title,
        resource_type=resource_type,
        file_path=file_path,
        file_mime=file_mime,
    )
    await resource.insert()
    return _resource_dict(resource)


@router.delete("/{course_id}/resources/{resource_id}", status_code=204)
async def delete_resource(
    course_id: str,
    resource_id: str,
    user: User = Depends(require_super_admin),
):
    resource = await CourseResource.find_one(
        CourseResource.id == PydanticObjectId(resource_id),
        CourseResource.course_id == PydanticObjectId(course_id),
    )
    if not resource:
        raise HTTPException(status_code=404, detail="Resource not found")
    await resource.delete()
