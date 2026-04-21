"""Candidate courses – list and show."""

from beanie import PydanticObjectId
from fastapi import APIRouter, Depends, HTTPException, Query

from app.deps import require_candidate
from app.models.models import Course, CourseResource, User

router = APIRouter(prefix="/candidate/courses", tags=["candidate-courses"])
PER_PAGE = 15

CATEGORY_LABELS = {
    "signalisation": "إشارات المرور",
    "conduite": "قواعد السياقة",
    "priorite": "الأولويات",
    "securite": "السلامة المرورية",
    "mecanique": "الميكانيك",
    "traffic_signs": "إشارات المرور",
}

TYPE_LABELS = {
    "audio": "صوتي",
    "video": "فيديو",
    "pdf": "PDF",
}


def _viewer_kind(resource_type: str | None, file_mime: str | None) -> str:
    if resource_type == "audio" or (file_mime and file_mime.startswith("audio/")):
        return "audio"
    if resource_type == "video" or (file_mime and file_mime.startswith("video/")):
        return "video"
    if resource_type == "pdf" or (file_mime and file_mime == "application/pdf"):
        return "pdf"
    return "note"


def _resource_item(r: CourseResource, index: int):
    kind = _viewer_kind(r.resource_type, r.file_mime)
    label = TYPE_LABELS.get(r.resource_type, r.resource_type)
    return {
        "key": str(r.id),
        "display_title": r.title or f"Resource {index + 1}",
        "meta_label": label,
        "type_label": label,
        "viewer_kind": kind,
        "viewer_url": r.file_path,
        "file_mime": r.file_mime,
        "display_note_body": None,
    }


def _selected_resource(r: CourseResource):
    kind = _viewer_kind(r.resource_type, r.file_mime)
    return {
        "key": str(r.id),
        "display_title": r.title or "Resource",
        "meta_label": TYPE_LABELS.get(r.resource_type, r.resource_type),
        "type_label": TYPE_LABELS.get(r.resource_type, r.resource_type),
        "viewer_kind": kind,
        "viewer_url": r.file_path,
        "file_mime": r.file_mime,
        "display_note_body": None,
    }


def _scope_filters(user: User):
    filters = [Course.is_active == True]
    if user.auto_school_id:
        filters.append(
            {"$or": [{"auto_school_id": user.auto_school_id}, {"auto_school_id": None}]}
        )
    else:
        filters.append(Course.auto_school_id == None)  # noqa: E711
    return filters


@router.get("")
async def index(page: int = Query(1, ge=1),
                user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    filters = _scope_filters(user)
    total = await Course.find(*filters).count()
    rows = await Course.find(*filters).sort(-Course.id).skip((page - 1) * PER_PAGE).limit(PER_PAGE).to_list()

    return {
        "courses": {
            "data": [
                {
                    "id": str(c.id),
                    "title": c.title,
                    "title_ar": c.title_ar,
                    "title_fr": c.title_fr,
                    "description": c.description,
                    "description_ar": c.description_ar,
                    "description_fr": c.description_fr,
                    "category": c.category,
                    "cover_url": c.cover_url,
                    "duration_minutes": c.duration_minutes,
                    "audio_path": c.audio_path,
                    "has_audio": bool(c.audio_path),
                }
                for c in rows
            ],
            "total": total,
            "last_page": max(1, -(-total // PER_PAGE)),
        },
        "categoryLabels": CATEGORY_LABELS,
    }


@router.get("/{course_id}")
async def show(course_id: str, resource: str | None = None,
               user: User = Depends(require_candidate)):
    if user.status != "active":
        raise HTTPException(status_code=403, detail="account_not_active")
    filters = _scope_filters(user)
    course = await Course.find_one(Course.id == PydanticObjectId(course_id), *filters)
    if not course:
        raise HTTPException(status_code=404, detail="Course not found")

    resources = await CourseResource.find(
        CourseResource.course_id == course.id, CourseResource.is_active == True
    ).to_list()

    # Build resourceItems list with course audio as first item if present
    resource_items = []
    audio_resource_key = None
    if course.audio_path:
        audio_resource_key = "course-audio"
        resource_items.append({
            "key": audio_resource_key,
            "display_title": "صوت الدرس",
            "meta_label": "صوتي",
            "type_label": "صوتي",
            "viewer_kind": "audio",
            "viewer_url": course.audio_path,
            "file_mime": "audio/mpeg",
            "display_note_body": None,
        })
    for i, r in enumerate(resources):
        resource_items.append(_resource_item(r, i))

    # Determine selected resource
    selected = None
    if resource:
        if resource == "course-audio" and course.audio_path:
            selected = {
                "key": "course-audio",
                "display_title": "صوت الدرس",
                "meta_label": "صوتي",
                "type_label": "صوتي",
                "viewer_kind": "audio",
                "viewer_url": course.audio_path,
                "file_mime": "audio/mpeg",
                "display_note_body": None,
            }
        else:
            for r in resources:
                if str(r.id) == resource:
                    selected = _selected_resource(r)
                    break

    # Check if Arabic content is unavailable
    show_arabic_unavailable = not course.title_ar and not course.description_ar

    return {
        "course": {
            "id": str(course.id),
            "title": course.title,
            "title_ar": course.title_ar,
            "title_fr": course.title_fr,
            "description": course.description,
            "description_ar": course.description_ar,
            "description_fr": course.description_fr,
            "category": course.category,
            "cover_url": course.cover_url,
            "audio_path": course.audio_path,
            "duration_minutes": course.duration_minutes,
        },
        "resourceItems": resource_items,
        "selectedResource": selected,
        "categoryLabels": CATEGORY_LABELS,
        "showArabicUnavailable": show_arabic_unavailable,
    }
