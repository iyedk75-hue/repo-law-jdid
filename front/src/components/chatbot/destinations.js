/** Map a logical chatbot destination to a web route. `base` is the admin base path
 * (`/admin` or `/super-admin`) for admin destinations; null for candidate. */
export function resolveDest(dest, base) {
  const b = base || '';
  const map = {
    dashboard: base ? `${b}/dashboard` : '/dashboard',
    quiz: '/quiz',
    quizHistory: '/quiz/history',
    courses: '/courses',
    profile: '/profile',
    candidates: `${b}/candidates`,
    candidatesCreate: `${b}/candidates/create`,
    exams: `${b}/exams`,
    examsCreate: `${b}/exams/create`,
    planning: `${b}/planning`,
  };
  return map[dest] || '/dashboard';
}
