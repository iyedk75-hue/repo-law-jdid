/** Shared API response types, mirrored from the FastAPI backend. */

export type Role = "candidate" | "admin" | "super_admin";

export interface User {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  role: Role;
  status: string;
  gender?: string | null;
  profile_avatar_url?: string | null;
  default_male_avatar?: string;
  default_female_avatar?: string;
}

export interface LoginResponse {
  user: User;
  access_token: string;
  session_verifier: string;
  token_type: string;
}

export interface Paginated<T> {
  data: T[];
  total: number;
  last_page: number;
}

// ── Candidate dashboard ──
export interface ChapterStat {
  key: string;
  label: string;
  count: number;
  avgScore: number;
  lastScore: number | null;
}
export interface CandidateDashboard {
  quizSessions: number;
  completedQuizzes: number;
  averageScore: number;
  coursesAvailable: number;
  nextExam: { id: string; exam_date: string; note?: string | null } | null;
  nextDrivingSession: { id: string; date: string; start_min: number; end_min: number; car_name: string } | null;
  canAccessLearning: boolean;
  hasQuestions: boolean;
  lastQuiz: { score: number; total_questions: number; completed_at?: string | null } | null;
  perChapterStats: ChapterStat[];
  finalExamStats: { count: number; avgScore: number; lastScore: number | null };
}

// ── Courses ──
export interface Course {
  id: string;
  title?: string | null;
  title_ar?: string | null;
  title_fr?: string | null;
  description?: string | null;
  description_ar?: string | null;
  description_fr?: string | null;
  category?: string | null;
  cover_url?: string | null;
  duration_minutes?: number | null;
  audio_path?: string | null;
  has_audio?: boolean;
}
export interface ResourceItem {
  key: string;
  display_title: string;
  meta_label?: string | null;
  type_label?: string | null;
  viewer_kind: "audio" | "video" | "pdf" | "note";
  viewer_url?: string | null;
  file_mime?: string | null;
  display_note_body?: string | null;
}
export interface CourseDetail {
  course: Course;
  resourceItems: ResourceItem[];
  selectedResource: ResourceItem | null;
  categoryLabels: Record<string, string>;
  showArabicUnavailable: boolean;
}

// ── Quiz ──
export interface QuizChapter {
  label: string;
  count: number;
  attempts: number;
  average_percentage: number | null;
  sample_question?: string | null;
  is_final_exam?: boolean;
}
export interface QuizQuestion {
  id: string;
  question_text: string;
  image_url?: string | null;
  audio_url?: string | null;
  options: { option_id: string; text: string }[];
  response_time_seconds: number;
}
export interface QuizProgress {
  answered: number;
  total: number;
  score: number;
}
export interface QuizResult {
  is_correct: boolean;
  selected_option: string;
  correct_answer: string;
  explanation?: string | null;
}
/** Unified shape returned by /quiz, /quiz/start, /quiz/submit. */
export interface QuizState {
  availableChapters?: Record<string, QuizChapter>;
  selectedChapter?: string;
  timer_seconds?: number | null;
  session?: { id: string; question_category?: string | null; chapter_label?: string; started_at?: string | null };
  question?: QuizQuestion;
  progress?: QuizProgress;
  quizResult?: QuizResult | null;
  completedSession?: { chapter?: string | null; score: number; total: number };
}
export interface QuizHistoryRow {
  id: string;
  question_category?: string | null;
  chapter_label: string;
  score: number;
  total_questions: number;
  status: string;
  started_at?: string | null;
  completed_at?: string | null;
}
export interface QuizHistory {
  sessions: Paginated<QuizHistoryRow>;
  bestChapter: any;
  weakestChapter: any;
  chapterStats: { label: string; key: string; percentage: number; attempts: number }[];
}

// ── Notifications ──
export interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  is_read: boolean;
  created_at?: string | null;
}
export interface NotificationsResponse {
  notifications: Paginated<Notification>;
  unreadCount: number;
}

// ── Admin ──
export interface AdminDashboard {
  schoolName?: string;
  candidateCount?: number;
  schoolQuota?: { current_candidates: number; max_candidates: number };
  quizSessionsCount?: number;
  recentCandidates?: { id: string; name?: string; userName?: string; email?: string | null; profile_avatar_url?: string | null; schoolName?: string }[];
  upcomingExamHighlights?: { id: string; userName: string; examDate: string; note?: string | null; profile_avatar_url?: string | null }[];
  registrationsByMonth?: number[];
  registrationMonthLabels?: string[];
}
export interface CandidateRow {
  id: string;
  name: string;
  email?: string | null;
  phone?: string | null;
  status: string;
  auto_school_name?: string;
  profile_avatar_url?: string | null;
}
export interface CandidateList {
  candidates: Paginated<CandidateRow>;
  schools: { id: string; name: string }[];
  schoolQuota: { school_id: string; school_name: string; max_candidates: number; current_candidates: number } | null;
  total: number;
}
export interface ExamRow {
  id: string;
  user_name: string;
  exam_date: string;
  status: string;
  note?: string | null;
}
export interface ExamList {
  exams: Paginated<ExamRow>;
  total: number;
}

// ── Planning (driving lessons) ──
export interface PlanningCar {
  id: string;
  name: string;
  plate?: string | null;
  color: string;
  is_active?: boolean;
}
export interface DrivingSession {
  id: string;
  car_id: string;
  user_id: string;
  date: string;
  start_min: number;
  end_min: number;
  status: string;
  note?: string | null;
  user_name?: string;
}
export interface PlanningDay {
  date: string;
  cars: PlanningCar[];
  sessions: DrivingSession[];
  day_start_min: number;
  day_end_min: number;
}

// ── Admin insights (analytics) ──
export interface InsightKpi {
  value: number;
  series: number[];
  delta: number | null;
}
export interface AdminInsights {
  month_labels: string[];
  kpis: {
    candidates: InsightKpi;
    completed_quizzes: InsightKpi;
    exams_passed: InsightKpi;
    avg_score: InsightKpi;
  };
  distribution: { bucket: string; count: number }[];
  chapters: { key: string; label: string; avg: number; attempts: number }[];
  pass_readiness: { bucket: string; passed: number; failed: number }[];
  throughput: { period: string; registrations: number; scheduled: number; passed: number }[];
  at_risk: { id: string; name: string; avg: number; next_exam: string | null }[];
}
