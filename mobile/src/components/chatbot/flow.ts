/**
 * Local guided-chatbot knowledge base (no LLM). Structure only — visible text lives
 * in i18n under `chatbot.*` (AR + FR). Drives the guided tree + local keyword search.
 */
export type Action =
  | { type: "goto"; node: string }
  | { type: "navigate"; dest: string; tipKey?: string }
  | { type: "whatsapp" }
  | { type: "restart" };

export interface Option {
  labelKey: string;
  action: Action;
}
export interface Node {
  promptKey: string;
  options: Option[];
}

export const ROOTS: Record<string, string> = { candidate: "cand_root", admin: "admin_root" };

export const NODES: Record<string, Node> = {
  cand_root: {
    promptKey: "chatbot.cand.root_prompt",
    options: [
      { labelKey: "chatbot.cand.quiz", action: { type: "navigate", dest: "quiz", tipKey: "chatbot.cand.quiz_tip" } },
      { labelKey: "chatbot.cand.courses", action: { type: "navigate", dest: "courses", tipKey: "chatbot.cand.courses_tip" } },
      { labelKey: "chatbot.cand.results", action: { type: "navigate", dest: "quizHistory", tipKey: "chatbot.cand.results_tip" } },
      { labelKey: "chatbot.cand.exam", action: { type: "navigate", dest: "dashboard", tipKey: "chatbot.cand.exam_tip" } },
      { labelKey: "chatbot.cand.driving", action: { type: "navigate", dest: "dashboard", tipKey: "chatbot.cand.driving_tip" } },
      { labelKey: "chatbot.cand.profile", action: { type: "navigate", dest: "profile", tipKey: "chatbot.cand.profile_tip" } },
      { labelKey: "chatbot.help", action: { type: "whatsapp" } },
    ],
  },
  admin_root: {
    promptKey: "chatbot.admin.root_prompt",
    options: [
      { labelKey: "chatbot.admin.add_candidate", action: { type: "navigate", dest: "candidatesCreate", tipKey: "chatbot.admin.add_candidate_tip" } },
      { labelKey: "chatbot.admin.find_candidate", action: { type: "navigate", dest: "candidates", tipKey: "chatbot.admin.find_candidate_tip" } },
      { labelKey: "chatbot.admin.create_exam", action: { type: "navigate", dest: "examsCreate", tipKey: "chatbot.admin.create_exam_tip" } },
      { labelKey: "chatbot.admin.planning", action: { type: "navigate", dest: "planning", tipKey: "chatbot.admin.planning_tip" } },
      { labelKey: "chatbot.admin.cars", action: { type: "navigate", dest: "planning", tipKey: "chatbot.admin.cars_tip" } },
      { labelKey: "chatbot.admin.profile", action: { type: "navigate", dest: "profile", tipKey: "chatbot.admin.profile_tip" } },
      { labelKey: "chatbot.help", action: { type: "whatsapp" } },
    ],
  },
};

interface SearchEntry {
  role: "candidate" | "admin" | "both";
  labelKey: string;
  keywords: string[];
  action: Action;
}

export const SEARCH: SearchEntry[] = [
  { role: "candidate", labelKey: "chatbot.cand.quiz", keywords: ["quiz", "test", "اختبار", "امتحان تجريبي", "كود", "code"], action: { type: "navigate", dest: "quiz", tipKey: "chatbot.cand.quiz_tip" } },
  { role: "candidate", labelKey: "chatbot.cand.courses", keywords: ["cours", "lecon", "leçon", "video", "vidéo", "pdf", "دروس", "درس", "فيديو"], action: { type: "navigate", dest: "courses", tipKey: "chatbot.cand.courses_tip" } },
  { role: "candidate", labelKey: "chatbot.cand.results", keywords: ["resultat", "résultat", "score", "historique", "نتائج", "نتيجة", "سجل"], action: { type: "navigate", dest: "quizHistory", tipKey: "chatbot.cand.results_tip" } },
  { role: "candidate", labelKey: "chatbot.cand.exam", keywords: ["examen", "date", "rendez-vous", "امتحان", "موعد", "تاريخ"], action: { type: "navigate", dest: "dashboard", tipKey: "chatbot.cand.exam_tip" } },
  { role: "candidate", labelKey: "chatbot.cand.driving", keywords: ["conduite", "seance", "séance", "voiture", "سياقة", "حصة", "سيارة"], action: { type: "navigate", dest: "dashboard", tipKey: "chatbot.cand.driving_tip" } },
  { role: "candidate", labelKey: "chatbot.cand.profile", keywords: ["profil", "compte", "mot de passe", "photo", "حساب", "كلمة السر", "صورة"], action: { type: "navigate", dest: "profile", tipKey: "chatbot.cand.profile_tip" } },
  { role: "admin", labelKey: "chatbot.admin.add_candidate", keywords: ["ajouter", "candidat", "inscrire", "nouveau", "إضافة", "مترشح", "تسجيل"], action: { type: "navigate", dest: "candidatesCreate", tipKey: "chatbot.admin.add_candidate_tip" } },
  { role: "admin", labelKey: "chatbot.admin.find_candidate", keywords: ["chercher", "trouver", "liste", "candidat", "بحث", "قائمة", "مترشح"], action: { type: "navigate", dest: "candidates", tipKey: "chatbot.admin.find_candidate_tip" } },
  { role: "admin", labelKey: "chatbot.admin.create_exam", keywords: ["examen", "programmer", "امتحان", "برمجة امتحان"], action: { type: "navigate", dest: "examsCreate", tipKey: "chatbot.admin.create_exam_tip" } },
  { role: "admin", labelKey: "chatbot.admin.planning", keywords: ["planning", "seance", "séance", "conduite", "planifier", "برمجة", "حصة", "سياقة"], action: { type: "navigate", dest: "planning", tipKey: "chatbot.admin.planning_tip" } },
  { role: "admin", labelKey: "chatbot.admin.cars", keywords: ["voiture", "vehicule", "véhicule", "car", "سيارة", "سيارات", "مركبة"], action: { type: "navigate", dest: "planning", tipKey: "chatbot.admin.cars_tip" } },
  { role: "admin", labelKey: "chatbot.admin.profile", keywords: ["profil", "compte", "mot de passe", "حساب", "كلمة السر"], action: { type: "navigate", dest: "profile", tipKey: "chatbot.admin.profile_tip" } },
  { role: "both", labelKey: "chatbot.help", keywords: ["aide", "contact", "whatsapp", "probleme", "problème", "مساعدة", "مشكلة", "اتصال"], action: { type: "whatsapp" } },
];

function norm(s: string): string {
  return (s || "").toLowerCase().replace(/[ـً-ْ]/g, "").trim();
}

export function searchEntries(query: string, role: "candidate" | "admin", t: (k: string) => string): Option[] {
  const qn = norm(query);
  if (qn.length < 2) return [];
  return SEARCH.filter((e) => e.role === role || e.role === "both").filter((e) => {
    if (e.keywords.some((k) => norm(k).includes(qn) || qn.includes(norm(k)))) return true;
    return norm(t(e.labelKey)).includes(qn);
  });
}
