/**
 * Local guided-chatbot knowledge base (no LLM). Structure only — all visible text
 * lives in i18n under `ui.chatbot.*` (AR + FR). Shared by the guided tree (Phase 1)
 * and the local keyword search (Phase 2).
 */

export const ROOTS = { candidate: 'cand_root', admin: 'admin_root' };

export const NODES = {
  cand_root: {
    promptKey: 'ui.chatbot.cand.root_prompt',
    options: [
      { labelKey: 'ui.chatbot.cand.quiz', action: { type: 'navigate', dest: 'quiz', tipKey: 'ui.chatbot.cand.quiz_tip' } },
      { labelKey: 'ui.chatbot.cand.courses', action: { type: 'navigate', dest: 'courses', tipKey: 'ui.chatbot.cand.courses_tip' } },
      { labelKey: 'ui.chatbot.cand.results', action: { type: 'navigate', dest: 'quizHistory', tipKey: 'ui.chatbot.cand.results_tip' } },
      { labelKey: 'ui.chatbot.cand.exam', action: { type: 'navigate', dest: 'dashboard', tipKey: 'ui.chatbot.cand.exam_tip' } },
      { labelKey: 'ui.chatbot.cand.driving', action: { type: 'navigate', dest: 'dashboard', tipKey: 'ui.chatbot.cand.driving_tip' } },
      { labelKey: 'ui.chatbot.cand.profile', action: { type: 'navigate', dest: 'profile', tipKey: 'ui.chatbot.cand.profile_tip' } },
      { labelKey: 'ui.chatbot.help', action: { type: 'whatsapp' } },
    ],
  },
  admin_root: {
    promptKey: 'ui.chatbot.admin.root_prompt',
    options: [
      { labelKey: 'ui.chatbot.admin.add_candidate', action: { type: 'navigate', dest: 'candidatesCreate', tipKey: 'ui.chatbot.admin.add_candidate_tip' } },
      { labelKey: 'ui.chatbot.admin.find_candidate', action: { type: 'navigate', dest: 'candidates', tipKey: 'ui.chatbot.admin.find_candidate_tip' } },
      { labelKey: 'ui.chatbot.admin.create_exam', action: { type: 'navigate', dest: 'examsCreate', tipKey: 'ui.chatbot.admin.create_exam_tip' } },
      { labelKey: 'ui.chatbot.admin.planning', action: { type: 'navigate', dest: 'planning', tipKey: 'ui.chatbot.admin.planning_tip' } },
      { labelKey: 'ui.chatbot.admin.cars', action: { type: 'navigate', dest: 'planning', tipKey: 'ui.chatbot.admin.cars_tip' } },
      { labelKey: 'ui.chatbot.admin.profile', action: { type: 'navigate', dest: 'profile', tipKey: 'ui.chatbot.admin.profile_tip' } },
      { labelKey: 'ui.chatbot.help', action: { type: 'whatsapp' } },
    ],
  },
};

/** Phase 2 — flat keyword index searched locally (no network, no LLM). */
export const SEARCH = [
  // Candidate
  { role: 'candidate', labelKey: 'ui.chatbot.cand.quiz', keywords: ['quiz', 'test', 'اختبار', 'امتحان تجريبي', 'كود', 'code'], action: { type: 'navigate', dest: 'quiz', tipKey: 'ui.chatbot.cand.quiz_tip' } },
  { role: 'candidate', labelKey: 'ui.chatbot.cand.courses', keywords: ['cours', 'lecon', 'leçon', 'video', 'vidéo', 'pdf', 'دروس', 'درس', 'فيديو'], action: { type: 'navigate', dest: 'courses', tipKey: 'ui.chatbot.cand.courses_tip' } },
  { role: 'candidate', labelKey: 'ui.chatbot.cand.results', keywords: ['resultat', 'résultat', 'score', 'historique', 'نتائج', 'نتيجة', 'سجل'], action: { type: 'navigate', dest: 'quizHistory', tipKey: 'ui.chatbot.cand.results_tip' } },
  { role: 'candidate', labelKey: 'ui.chatbot.cand.exam', keywords: ['examen', 'date', 'rendez-vous', 'امتحان', 'موعد', 'تاريخ'], action: { type: 'navigate', dest: 'dashboard', tipKey: 'ui.chatbot.cand.exam_tip' } },
  { role: 'candidate', labelKey: 'ui.chatbot.cand.driving', keywords: ['conduite', 'seance', 'séance', 'voiture', 'سياقة', 'حصة', 'سيارة'], action: { type: 'navigate', dest: 'dashboard', tipKey: 'ui.chatbot.cand.driving_tip' } },
  { role: 'candidate', labelKey: 'ui.chatbot.cand.profile', keywords: ['profil', 'compte', 'mot de passe', 'photo', 'حساب', 'كلمة السر', 'صورة'], action: { type: 'navigate', dest: 'profile', tipKey: 'ui.chatbot.cand.profile_tip' } },
  // Admin
  { role: 'admin', labelKey: 'ui.chatbot.admin.add_candidate', keywords: ['ajouter', 'candidat', 'inscrire', 'nouveau', 'إضافة', 'مترشح', 'تسجيل'], action: { type: 'navigate', dest: 'candidatesCreate', tipKey: 'ui.chatbot.admin.add_candidate_tip' } },
  { role: 'admin', labelKey: 'ui.chatbot.admin.find_candidate', keywords: ['chercher', 'trouver', 'liste', 'candidat', 'بحث', 'قائمة', 'مترشح'], action: { type: 'navigate', dest: 'candidates', tipKey: 'ui.chatbot.admin.find_candidate_tip' } },
  { role: 'admin', labelKey: 'ui.chatbot.admin.create_exam', keywords: ['examen', 'programmer', 'planifier examen', 'امتحان', 'برمجة امتحان'], action: { type: 'navigate', dest: 'examsCreate', tipKey: 'ui.chatbot.admin.create_exam_tip' } },
  { role: 'admin', labelKey: 'ui.chatbot.admin.planning', keywords: ['planning', 'seance', 'séance', 'conduite', 'planifier', 'برمجة', 'حصة', 'سياقة'], action: { type: 'navigate', dest: 'planning', tipKey: 'ui.chatbot.admin.planning_tip' } },
  { role: 'admin', labelKey: 'ui.chatbot.admin.cars', keywords: ['voiture', 'vehicule', 'véhicule', 'car', 'سيارة', 'سيارات', 'مركبة'], action: { type: 'navigate', dest: 'planning', tipKey: 'ui.chatbot.admin.cars_tip' } },
  { role: 'admin', labelKey: 'ui.chatbot.admin.profile', keywords: ['profil', 'compte', 'mot de passe', 'حساب', 'كلمة السر'], action: { type: 'navigate', dest: 'profile', tipKey: 'ui.chatbot.admin.profile_tip' } },
  // Both
  { role: 'both', labelKey: 'ui.chatbot.help', keywords: ['aide', 'contact', 'whatsapp', 'probleme', 'problème', 'مساعدة', 'مشكلة', 'اتصال'], action: { type: 'whatsapp' } },
];

/** Normalize for matching: lowercase + strip common Arabic diacritics/tatweel. */
function norm(s) {
  return (s || '')
    .toLowerCase()
    .replace(/[ـً-ْ]/g, '') // tatweel + harakat
    .trim();
}

/** Local keyword search over SEARCH, scoped to the user's role. Returns matching entries. */
export function searchEntries(query, role, t) {
  const qn = norm(query);
  if (qn.length < 2) return [];
  return SEARCH.filter((e) => e.role === role || e.role === 'both').filter((e) => {
    if (e.keywords.some((k) => norm(k).includes(qn) || qn.includes(norm(k)))) return true;
    return norm(t(e.labelKey)).includes(qn);
  });
}
