import { get, post, patch, put, del, postForm } from "./client";
import type {
  AdminDashboard,
  AdminInsights,
  CandidateDashboard,
  CandidateList,
  CourseDetail,
  ExamList,
  LoginResponse,
  NotificationsResponse,
  Paginated,
  PlanningCar,
  PlanningDay,
  QuizHistory,
  QuizState,
  User,
  Course,
} from "./types";

// ─────────── Auth (mobile bearer endpoints) ───────────
export const authApi = {
  login: (email: string, password: string, remember = true) =>
    post<LoginResponse>("/mobile/login", { email, password, remember }),
  adminLogin: (email: string, password: string, remember = true) =>
    post<LoginResponse>("/mobile/admin/login", { email, password, remember }),
  me: () => get<{ user: User }>("/mobile/user"),
  logout: () => post<{ message: string }>("/mobile/logout"),
  register: (body: { name: string; email: string; password: string; password_confirmation: string }) =>
    post<{ user: User }>("/register", body),
  forgotPassword: (email: string) => post<any>("/forgot-password", { email }),
};

// ─────────── Candidate ───────────
export const candidateApi = {
  dashboard: () => get<CandidateDashboard>("/candidate/dashboard"),
  courses: () => get<{ courses: Paginated<Course>; categoryLabels: Record<string, string> }>("/candidate/courses"),
  course: (id: string, resource?: string) =>
    get<CourseDetail>(`/candidate/courses/${id}`, resource ? { resource } : undefined),
  notifications: (page = 1) => get<NotificationsResponse>("/candidate/notifications", { page }),
  markRead: (id: string) => patch<{ ok: boolean }>(`/candidate/notifications/${id}/read`),
  markAllRead: () => post<{ ok: boolean }>("/candidate/notifications/read-all"),
  // Quiz
  quizState: (chapter = "") => get<QuizState>("/candidate/quiz", chapter ? { chapter } : undefined),
  quizStart: (chapter: string, difficulty?: string) =>
    post<QuizState>("/candidate/quiz/start", { chapter, difficulty }),
  quizSubmit: (question_id: string, selected_option: string) =>
    post<QuizState>("/candidate/quiz/submit", { question_id, selected_option }),
  quizCancel: () => post<QuizState>("/candidate/quiz/cancel"),
  quizHistory: (page = 1, per_page = 10) => get<QuizHistory>("/candidate/quiz/history", { page, per_page }),
};

// ─────────── Support (chatbot WhatsApp handoff) ───────────
export const supportApi = {
  contact: () => get<{ whatsapp: string | null }>("/support-contact"),
};

// ─────────── Profile (shared) ───────────
export const profileApi = {
  show: () => get<User>("/profile"),
  updatePassword: (current_password: string, password: string, password_confirmation: string) =>
    put<{ message: string }>("/password", { current_password, password, password_confirmation }),
  update: (form: FormData) => postForm<{ user: User }>("/profile", form, "patch"),
};

// ─────────── School admin ───────────
export const adminApi = {
  dashboard: () => get<AdminDashboard>("/admin/dashboard"),
  insights: () => get<AdminInsights>("/admin/insights"),
  candidates: (params: { q?: string; page?: number; per_page?: number } = {}) =>
    get<CandidateList>("/admin/candidates", params),
  candidate: (id: string) => get<any>(`/admin/candidates/${id}`),
  createForm: () => get<{ schools: any[] }>("/admin/candidates/create"),
  createCandidate: (form: FormData) => postForm<User>("/admin/candidates", form, "post"),
  updateCandidate: (id: string, form: FormData) => postForm<User>(`/admin/candidates/${id}`, form, "patch"),
  // Exams
  exams: (page = 1) => get<ExamList>("/admin/exams", { page }),
  examCreateForm: () => get<{ candidates: { id: string; name: string; has_scheduled: boolean }[] }>("/admin/exams/create"),
  createExam: (body: { user_id: string; exam_date: string; status?: string; note?: string }) =>
    post<any>("/admin/exams", body),
  updateExam: (id: string, body: { exam_date?: string; status?: string; note?: string }) =>
    patch<any>(`/admin/exams/${id}`, body),
  deleteExam: (id: string) => del<void>(`/admin/exams/${id}`),
  // Planning (driving lessons)
  cars: () => get<{ cars: PlanningCar[] }>("/admin/cars"),
  createCar: (body: { name: string; color: string; plate?: string }) => post<PlanningCar>("/admin/cars", body),
  updateCar: (id: string, body: { name?: string; color?: string; plate?: string; is_active?: boolean }) =>
    patch<PlanningCar>(`/admin/cars/${id}`, body),
  deleteCar: (id: string) => del<{ status: string }>(`/admin/cars/${id}`),
  planningDay: (date: string) => get<PlanningDay>("/admin/driving-sessions", { date }),
  createSession: (body: { car_id: string; user_id: string; date: string; start_min: number; end_min: number; note?: string }) =>
    post<any>("/admin/driving-sessions", body),
  updateSession: (id: string, body: { start_min?: number; end_min?: number; status?: string; note?: string }) =>
    patch<any>(`/admin/driving-sessions/${id}`, body),
  deleteSession: (id: string) => del<void>(`/admin/driving-sessions/${id}`),
};
