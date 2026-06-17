from __future__ import annotations

from datetime import datetime
from typing import Any, Optional

from pydantic import BaseModel, EmailStr


# ─────────────────── Auth ───────────────────
class LoginRequest(BaseModel):
    email: str  # accepts email or phone number
    password: str
    remember: bool = False


class RegisterRequest(BaseModel):
    name: str
    email: EmailStr
    password: str
    password_confirmation: str


class ForgotPasswordRequest(BaseModel):
    email: EmailStr


class ResetPasswordRequest(BaseModel):
    token: str
    email: EmailStr
    password: str
    password_confirmation: str


class ConfirmPasswordRequest(BaseModel):
    password: str


# ─────────────────── User ───────────────────
class UserOut(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    role: str
    status: str
    gender: Optional[str] = None
    account_type: Optional[str] = "code"  # "code" | "conduite" (ground-prep)
    profile_avatar_url: Optional[str] = None
    default_male_avatar: str = "/avatars/male.png"
    default_female_avatar: str = "/avatars/female.png"


class LoginResponse(BaseModel):
    user: UserOut


# ─────────────────── Auto-School ───────────────────
class AutoSchoolCreate(BaseModel):
    name: str
    city: Optional[str] = None
    address: Optional[str] = None
    whatsapp_phone: Optional[str] = None
    is_active: bool = True


class AutoSchoolUpdate(BaseModel):
    name: Optional[str] = None
    city: Optional[str] = None
    address: Optional[str] = None
    whatsapp_phone: Optional[str] = None
    is_active: Optional[bool] = None


class AutoSchoolOut(BaseModel):
    id: str
    name: str
    city: Optional[str] = None
    address: Optional[str] = None
    whatsapp_phone: Optional[str] = None
    is_active: bool = True
    admin_count: int = 0
    candidate_count: int = 0


# ─────────────────── School Admin ───────────────────
class SchoolAdminCreate(BaseModel):
    name: str
    email: EmailStr
    phone: Optional[str] = None
    password: str
    password_confirmation: str
    status: str = "active"


class SchoolAdminUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    phone: Optional[str] = None
    status: Optional[str] = None


# ─────────────────── Candidate ───────────────────
class CandidateOut(BaseModel):
    id: str
    name: str
    email: Optional[str] = None
    phone: Optional[str] = None
    status: str
    auto_school_name: str = ""
    registered_at: str = ""
    quiz_sessions_count: int = 0


# ─────────────────── Exam Schedule ───────────────────
class ExamCreate(BaseModel):
    user_id: str
    exam_date: str
    status: str = "scheduled"
    note: Optional[str] = None


class ExamUpdate(BaseModel):
    exam_date: Optional[str] = None
    status: Optional[str] = None
    note: Optional[str] = None


class ExamOut(BaseModel):
    id: str
    user_name: str = ""
    exam_date: str
    status: str = "scheduled"
    note: Optional[str] = None


# ─────────────────── Question + Options ───────────────────
class QuestionOptionOut(BaseModel):
    id: str
    option_id: str
    text: str


class QuestionOptionIn(BaseModel):
    option_id: str
    text: str


class QuestionCreate(BaseModel):
    question_text: str
    category: str
    correct_answer: str
    difficulty: str = "medium"
    options: list[QuestionOptionIn]


class QuestionUpdate(BaseModel):
    question_text: Optional[str] = None
    category: Optional[str] = None
    correct_answer: Optional[str] = None
    difficulty: Optional[str] = None
    options: Optional[list[QuestionOptionIn]] = None


class QuestionOut(BaseModel):
    id: str
    question_text: str
    category: str
    image_url: Optional[str] = None
    correct_answer: str
    difficulty: str = "medium"
    is_active: bool
    options: list[QuestionOptionOut] = []


# ─────────────────── Quiz ───────────────────
class QuizStartRequest(BaseModel):
    chapter: str
    difficulty: Optional[str] = None


class QuizSubmitRequest(BaseModel):
    session_id: str
    answer: str


class QuizAnswerOut(BaseModel):
    id: str
    question_id: str
    selected_option: Optional[str] = None
    is_correct: bool = False


class QuizSessionOut(BaseModel):
    id: str
    difficulty: Optional[str] = None
    question_category: Optional[str] = None
    score: float = 0
    total_questions: int = 0
    status: str = "in_progress"
    started_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None


# ─────────────────── Course ───────────────────
class CourseResourceOut(BaseModel):
    id: str
    resource_type: Optional[str] = None
    title: Optional[str] = None
    file_path: Optional[str] = None
    file_mime: Optional[str] = None
    is_active: bool = True


class CourseOut(BaseModel):
    id: str
    title: Optional[str] = None
    title_ar: Optional[str] = None
    title_fr: Optional[str] = None
    description: Optional[str] = None
    description_ar: Optional[str] = None
    description_fr: Optional[str] = None
    category: Optional[str] = None
    cover_url: Optional[str] = None
    audio_path: Optional[str] = None
    duration_minutes: Optional[int] = None
    is_active: bool = True


# ─────────────────── Profile ───────────────────
class ProfileUpdateRequest(BaseModel):
    name: Optional[str] = None
    email: Optional[EmailStr] = None
    gender: Optional[str] = None
    remove_profile_photo: bool = False


class PasswordUpdateRequest(BaseModel):
    current_password: str
    password: str
    password_confirmation: str


class DeleteAccountRequest(BaseModel):
    password: str


# ─────────────────── Car ───────────────────
class CarCreate(BaseModel):
    name: str
    plate: Optional[str] = None
    color: str = "#2563eb"
    kilometrage: Optional[int] = None
    insurance_date: str
    inspection_date: str


class CarUpdate(BaseModel):
    name: Optional[str] = None
    plate: Optional[str] = None
    color: Optional[str] = None
    is_active: Optional[bool] = None
    kilometrage: Optional[int] = None
    insurance_date: Optional[str] = None
    inspection_date: Optional[str] = None


# ─────────────────── Driving Session ───────────────────
class DrivingSessionCreate(BaseModel):
    car_id: str
    user_id: str
    date: str  # YYYY-MM-DD
    start_min: int
    end_min: int
    note: Optional[str] = None


class DrivingSessionUpdate(BaseModel):
    car_id: Optional[str] = None
    date: Optional[str] = None
    start_min: Optional[int] = None
    end_min: Optional[int] = None
    status: Optional[str] = None
    note: Optional[str] = None


# ─────────────────── Pagination ───────────────────
class PaginatedResponse(BaseModel):
    data: list[Any]
    total: int = 0
    last_page: int = 1
