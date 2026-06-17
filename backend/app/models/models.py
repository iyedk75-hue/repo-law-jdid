from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from beanie import Document, PydanticObjectId
from pydantic import Field
from pymongo import IndexModel, ASCENDING
from app.datetime_utils import utc_iso


def _now():
    return datetime.now(timezone.utc)


# ────────────────────────── Auto-School ──────────────────────────
class AutoSchool(Document):
    name: str
    city: Optional[str] = None
    address: Optional[str] = None
    whatsapp_phone: Optional[str] = None
    max_candidates: int = 0
    is_active: bool = True
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "auto_schools"


# ────────────────────────── User ──────────────────────────
class User(Document):
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    password_hash: str
    role: str = "candidate"  # super_admin | admin | candidate
    status: str = "active"  # active | inactive
    gender: Optional[str] = None
    profile_avatar_url: Optional[str] = None
    email_verified_at: Optional[datetime] = None
    # "code" (code de la route) | "conduite" (driving). Gates driving-lesson
    # notifications. The super-admin selector that sets this ships later; the
    # field + serialization are in place so it works without backend changes.
    account_type: Optional[str] = "code"
    # Pending account_type change requested by a school admin, awaiting super-admin approval.
    pending_account_type: Optional[str] = None
    pending_account_type_by: Optional[PydanticObjectId] = None
    pending_account_type_at: Optional[datetime] = None
    auto_school_id: Optional[PydanticObjectId] = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "users"
        indexes = [
            IndexModel([("email", ASCENDING)], unique=True, sparse=True),
            IndexModel([("phone", ASCENDING)], unique=True, sparse=True),
        ]

    def is_admin(self) -> bool:
        return self.role in ("admin", "super_admin")

    def is_super_admin(self) -> bool:
        return self.role == "super_admin"

    def is_school_admin(self) -> bool:
        return self.role == "admin"

    @property
    def registered_at(self) -> str:
        return utc_iso(self.created_at)

    @property
    def auto_school_name(self) -> str:
        return ""  # resolved at query time

    @property
    def default_male_avatar(self) -> str:
        return "/avatars/male.png"

    @property
    def default_female_avatar(self) -> str:
        return "/avatars/female.png"


# ────────────────────────── Exam Schedule ──────────────────────────
class ExamSchedule(Document):
    user_id: PydanticObjectId
    auto_school_id: Optional[PydanticObjectId] = None
    exam_date: str
    status: str = "scheduled"  # scheduled | passed | failed | cancelled
    note: Optional[str] = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "exam_schedules"


# ────────────────────────── Car (driving-school vehicle) ──────────────
class Car(Document):
    auto_school_id: PydanticObjectId
    name: str
    plate: Optional[str] = None
    color: str = "#2563eb"  # hex; used for the agenda column/bar
    is_active: bool = True
    kilometrage: Optional[int] = None
    maintenance_baseline_km: Optional[int] = None
    insurance_date: Optional[str] = None  # "YYYY-MM-DD"
    inspection_date: Optional[str] = None  # "YYYY-MM-DD" (visite technique)
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "cars"


# ────────────────────────── Driving Session (agenda lesson) ──────────────
class DrivingSession(Document):
    auto_school_id: PydanticObjectId
    car_id: PydanticObjectId
    user_id: PydanticObjectId  # candidate
    date: str  # "YYYY-MM-DD" (school-local day)
    start_min: int  # minutes from midnight (e.g. 480 = 08:00)
    end_min: int  # exclusive; must be > start_min
    status: str = "scheduled"  # scheduled | done | cancelled
    note: Optional[str] = None
    created_by: Optional[PydanticObjectId] = None
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "driving_sessions"


# ────────────────────────── Question Option (embedded) ──────────────
class QuestionOption(Document):
    question_id: PydanticObjectId
    option_id: str  # a, b, c, d
    text: str

    class Settings:
        name = "question_options"


# ────────────────────────── Question ──────────────────────────
class Question(Document):
    auto_school_id: Optional[PydanticObjectId] = None
    category: str
    question_text: str
    image_url: Optional[str] = None
    audio_url: Optional[str] = None
    correct_answer: str
    difficulty: str = "medium"  # easy | medium | hard
    response_time_seconds: Optional[int] = None  # per-question time limit (optional)
    is_active: bool = True
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "questions"


# ────────────────────────── Quiz Answer ──────────────────────────
class QuizAnswer(Document):
    quiz_session_id: PydanticObjectId
    question_id: PydanticObjectId
    selected_option: Optional[str] = None
    is_correct: bool = False

    class Settings:
        name = "quiz_answers"


# ────────────────────────── Quiz Session ──────────────────────────
class QuizSession(Document):
    user_id: PydanticObjectId
    difficulty: Optional[str] = None
    question_category: Optional[str] = None
    score: float = 0
    total_questions: int = 0
    status: str = "in_progress"  # in_progress | completed
    started_at: datetime = Field(default_factory=_now)
    completed_at: Optional[datetime] = None

    class Settings:
        name = "quiz_sessions"


# ────────────────────────── Course ──────────────────────────
class Course(Document):
    auto_school_id: Optional[PydanticObjectId] = None
    category: Optional[str] = None
    title: Optional[str] = None
    title_ar: Optional[str] = None
    title_fr: Optional[str] = None
    description: Optional[str] = None
    description_ar: Optional[str] = None
    description_fr: Optional[str] = None
    audio_path: Optional[str] = None
    cover_url: Optional[str] = None
    duration_minutes: Optional[int] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=_now)
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "courses"


# ────────────────────────── Course Resource ──────────────────────────
class CourseResource(Document):
    course_id: PydanticObjectId
    resource_type: Optional[str] = None  # video, pdf, audio
    title: Optional[str] = None
    file_path: Optional[str] = None
    file_mime: Optional[str] = None
    is_active: bool = True
    created_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "course_resources"


# ────────────────────────── Login Log ──────────────────────────
class LoginLog(Document):
    user_id: PydanticObjectId
    user_name: str = ""
    user_email: str = ""
    user_role: str = ""
    action: str = "login"  # login
    device_type: str = "PC"  # PC, Mobile, Tablet
    ip_address: Optional[str] = None
    device_id: Optional[str] = None
    # Legacy field kept for backward compatibility with existing Mongo documents.
    mac_address: Optional[str] = None
    os: Optional[str] = None
    user_agent: Optional[str] = None
    created_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "login_logs"


# ────────────────────────── Active Session (single-device) ──────────────────────────
class ActiveSession(Document):
    user_id: PydanticObjectId
    session_token: str
    session_verifier_hash: Optional[str] = None
    device_type: str = "PC"
    device_id: Optional[str] = None
    ip_address: Optional[str] = None
    user_agent: Optional[str] = None
    password_confirmed_at: Optional[datetime] = None
    expires_at: datetime = Field(default_factory=_now)
    created_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "active_sessions"


# ────────────────────────── Notification ──────────────────────────
class Notification(Document):
    user_id: PydanticObjectId
    title: str
    message: str
    is_read: bool = False
    type: str = "general"  # exam_reminder | account_status | account_type_changed | candidate_added | general
    # Actionable notifications (e.g. super-admin approval requests).
    action_type: Optional[str] = None  # e.g. "account_type_request"
    ref_id: Optional[PydanticObjectId] = None  # the referenced entity (candidate)
    status: Optional[str] = None  # "pending" | "approved" | "rejected" | "superseded"
    meta: Optional[dict] = None
    created_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "notifications"


# ────────────────────────── App Settings (singleton) ──────────────────────────
class AppSettings(Document):
    key: str = "global"
    quiz_timer_minutes: int = 0
    quiz_timer_seconds: int = 0
    final_exam_question_count: int = 30
    updated_at: datetime = Field(default_factory=_now)

    class Settings:
        name = "app_settings"
