import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonDashboard } from '@/components/ui/Skeleton';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { parseApiDate } from '@/lib/datetime';

/* ── Circular Progress Ring (Warm Craft) ────────────── */
function ProgressRing({ pct = 0, size = 140, stroke = 12, color = '#c2410c', label = '' }) {
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const offset = circ - (pct / 100) * circ;
  return (
    <div className="flex flex-col items-center gap-2">
      <svg width={size} height={size} style={{ '--ring-circ': circ, '--ring-offset': offset }}>
        <circle cx={size / 2} cy={size / 2} r={r} strokeWidth={stroke} className="cand-ring-track" />
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke}
          className="cand-ring-fill" />
        <text x="50%" y="50%" textAnchor="middle" dominantBaseline="central"
          className="cand-ring-value" style={{ fontSize: size > 120 ? '1.5rem' : '1.1rem' }}>{pct}%</text>
      </svg>
      {label && <span className="text-xs font-semibold text-stone-500 text-center leading-tight max-w-[120px]">{label}</span>}
    </div>
  );
}

export default function CandidateDashboard() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [showStats, setShowStats] = useState(false);

  useEffect(() => {
    api.get('/candidate/dashboard').then(setData);
  }, []);

  if (!data) {
    return <AppLayout><div className="py-8"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><SkeletonDashboard /></div></div></AppLayout>;
  }

  const schoolName = data?.schoolName;
  const canAccessLearning = data?.canAccessLearning ?? false;
  const hasQuestions = data?.hasQuestions ?? false;
  const lastQuiz = data?.lastQuiz;
  const nextExam = data?.nextExam;
  const isActive = user?.status === 'active';
  const statusLabel = isActive ? t('ui.common.status_values.active') : t('ui.common.status_values.inactive');

  const completedQuizzes = data?.completedQuizzes ?? 0;
  const coursesAvailable = data?.coursesAvailable ?? 0;
  const avgScore = data?.averageScore ?? 0;
  const perChapterStats = data?.perChapterStats ?? [];
  const finalStats = data?.finalExamStats ?? { count: 0, avgScore: 0, lastScore: null };
  const quizNeeded = Math.max(0, 5 - completedQuizzes);

  const examDateFmt = nextExam?.exam_date
    ? parseApiDate(nextExam.exam_date)?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  const createdDateFmt = user?.created_at
    ? parseApiDate(user.created_at)?.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })
    : '—';

  return (
    <AppLayout>
      <div className="py-10">
        <div className="mx-auto max-w-7xl space-y-10 px-4 sm:px-6 lg:px-8">

          {/* ═══ 1 · Hero Section ═══ */}
          <section className="cand-hero-bg relative px-8 py-12 sm:px-12 sm:py-16 cand-enter cand-d1">
            {/* Decorative radial blurs */}
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <div className="absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl" />
              <div className="absolute -bottom-16 end-1/6 h-56 w-56 rounded-full bg-orange-400/15 blur-3xl" />
            </div>

            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl space-y-3">
                <p className="cand-overline">{t('ui.candidate_dashboard.kicker')}</p>
                <h2 className="cand-display text-4xl sm:text-5xl">
                  {t('ui.candidate_dashboard.welcome')}{' '}
                  {t('ui.candidate_dashboard.welcome_name', { name: user?.name })}
                </h2>
              </div>

              <div className="flex flex-col items-stretch gap-2">
                {/* School badge */}
                {schoolName && (
                  <div className="flex items-center gap-3 rounded-2xl border border-stone-200/60 bg-white/70 px-5 py-3 shadow-sm backdrop-blur-sm">
                    <svg className="h-8 w-8 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                      <polyline points="9 22 9 12 15 12 15 22" />
                    </svg>
                    <div>
                      <p className="cand-overline" style={{ fontSize: '0.6rem' }}>{t('ui.candidate_dashboard.school')}</p>
                      <p className="text-sm font-bold text-stone-800">{schoolName}</p>
                    </div>
                  </div>
                )}

                {/* Permit badge */}
                <div className="flex items-center gap-3 rounded-2xl border border-stone-200/60 bg-white/70 px-5 py-3 shadow-sm backdrop-blur-sm">
                  <svg className="h-8 w-8 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                    <polyline points="14 2 14 8 20 8" />
                  </svg>
                  <div>
                    <p className="cand-overline" style={{ fontSize: '0.6rem' }}>{t('ui.candidate_dashboard.category')}</p>
                    <p className="text-sm font-bold text-stone-800">{t('ui.candidate_dashboard.permit_b')}</p>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* ═══ 2 · Stat Cards ═══ */}
          <section className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {/* Status */}
            <div className="cand-card cand-lift cand-enter cand-d2 flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-amber-50">
                <svg className="h-6 w-6 text-amber-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="7" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-stone-400">{t('ui.candidate_dashboard.status')}</p>
                <p className="mt-0.5 text-lg font-extrabold text-stone-900">{t('ui.candidate_dashboard.status_verified')}</p>
              </div>
              <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-bold ${isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-orange-50 text-orange-700'}`}>
                {statusLabel}
              </span>
            </div>

            {/* Last Quiz */}
            <div className="cand-card cand-lift cand-enter cand-d3 flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-stone-100">
                <svg className="h-6 w-6 text-stone-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-stone-400">{t('ui.candidate_dashboard.last_quiz')}</p>
                <p className="mt-0.5 text-lg font-extrabold text-stone-900">
                  {lastQuiz ? `${lastQuiz.score}/${lastQuiz.total_questions}` : t('ui.common.no_quiz')}
                </p>
              </div>
              {lastQuiz && (
                <span className="inline-flex items-center rounded-full bg-orange-50 px-3 py-1 text-xs font-bold text-orange-700">
                  {t('ui.candidate_dashboard.recent_label')}
                </span>
              )}
            </div>

            {/* Next Exam — accent top border */}
            <div className="cand-card cand-card-accent cand-lift cand-enter cand-d4 flex items-center gap-4 p-6">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-orange-50">
                <svg className="h-6 w-6 text-orange-600" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" />
                </svg>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-stone-400">{t('ui.candidate_dashboard.next_exam')}</p>
                <p className="mt-0.5 text-lg font-extrabold text-stone-900">
                  {examDateFmt ?? t('ui.common.exam_unplanned')}
                </p>
              </div>
            </div>
          </section>

          {/* ═══ 3 · CTA + Timeline Row ═══ */}
          <div className="grid gap-6 lg:grid-cols-2">
            {/* CTA — dark warm panel */}
            <div className="cand-card-dark cand-grain cand-enter cand-d5 flex flex-col justify-between gap-6 p-8 sm:p-10">
              <div className="space-y-3">
                <h3 className="cand-display text-2xl sm:text-3xl" style={{ color: '#fef7ee' }}>
                  {t('ui.candidate_dashboard.ready_title')}
                </h3>
                <p className="text-sm leading-relaxed text-stone-400">
                  {t('ui.candidate_dashboard.ready_body')}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                {hasQuestions && canAccessLearning && (
                  <Link to="/quiz" className="cand-btn cand-btn-primary">
                    {t('ui.candidate_dashboard.start_quiz_btn')}
                  </Link>
                )}
                {canAccessLearning && (
                  <Link to="/courses" className="cand-btn cand-btn-dark">
                    {t('ui.candidate_dashboard.resume_courses_btn')}
                  </Link>
                )}
              </div>
            </div>

            {/* Timeline — white card */}
            <div className="cand-card cand-enter cand-d6 p-8">
              <p className="cand-overline mb-6">{t('ui.candidate_dashboard.next_steps')}</p>

              <div className="relative flex flex-col gap-7 ps-12">
                {/* Vertical connector line */}
                <div className="cand-timeline-line absolute start-[1.06rem] top-4 bottom-4" />

                {/* Step 1 — Admin (done) */}
                <div className="relative flex items-start gap-4">
                  <div className="cand-timeline-dot cand-timeline-dot-done absolute start-[-2.94rem]" style={{ top: 0 }}>
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-800">{t('ui.candidate_dashboard.step_admin')}</p>
                    <p className="mt-0.5 text-xs text-stone-400">{t('ui.candidate_dashboard.step_admin_done', { date: createdDateFmt })}</p>
                  </div>
                </div>

                {/* Step 2 — Code Exam */}
                <div className="relative flex items-start gap-4">
                  <div className={`cand-timeline-dot absolute start-[-2.94rem] ${nextExam ? 'cand-timeline-dot-active' : 'cand-timeline-dot-pending'}`} style={{ top: 0 }}>
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" /><path d="M3 10h18" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-800">{t('ui.candidate_dashboard.step_code_exam')}</p>
                    <p className="mt-0.5 text-xs text-stone-400">
                      {examDateFmt ? t('ui.candidate_dashboard.step_code_exam_desc', { date: examDateFmt }) : t('ui.common.exam_unplanned')}
                    </p>
                  </div>
                </div>

                {/* Recommendation box */}
                {quizNeeded > 0 && (
                  <div className="ms-0 rounded-xl border border-amber-200/60 bg-amber-50/60 px-4 py-3">
                    <p className="text-[0.65rem] font-bold uppercase tracking-widest text-amber-700">{t('ui.candidate_dashboard.recommendation')}</p>
                    <p className="mt-1 text-xs text-amber-800/80">{t('ui.candidate_dashboard.step_recommendation', { count: quizNeeded })}</p>
                  </div>
                )}

                {/* Step 3 — Driving Lessons */}
                <div className="relative flex items-start gap-4">
                  <div className="cand-timeline-dot cand-timeline-dot-pending absolute start-[-2.94rem]" style={{ top: 0 }}>
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="10" /><path d="m9 12 2 2 4-4" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-800">{t('ui.candidate_dashboard.step_driving')}</p>
                    <p className="mt-0.5 text-xs text-stone-400">{t('ui.candidate_dashboard.step_driving_desc')}</p>
                  </div>
                </div>

                {/* Step 4 — Practical Exam */}
                <div className="relative flex items-start gap-4">
                  <div className="cand-timeline-dot cand-timeline-dot-pending absolute start-[-2.94rem]" style={{ top: 0 }}>
                    <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01z" />
                    </svg>
                  </div>
                  <div>
                    <p className="text-sm font-bold text-stone-800">{t('ui.candidate_dashboard.step_practical')}</p>
                    <p className="mt-0.5 text-xs text-stone-400">{t('ui.candidate_dashboard.step_practical_desc')}</p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* ═══ 4 · Progress Section ═══ */}
          <div className="grid gap-6 sm:grid-cols-2">
            {/* Overall Progress */}
            <div className="cand-card cand-enter cand-d7 flex flex-col items-center p-8 text-center">
              <p className="cand-overline mb-5">{t('ui.candidate_dashboard.overall_progress')}</p>
              <ProgressRing pct={Math.round(avgScore)} size={150} stroke={13} color="#c2410c" />
              <p className="mt-4 text-sm text-stone-400">
                {t('ui.candidate_dashboard.sessions_count')}: <span className="font-bold text-stone-700">{completedQuizzes}</span>
              </p>
            </div>

            {/* Final Exam */}
            <div className="cand-card cand-enter cand-d8 flex flex-col items-center p-8 text-center">
              <p className="cand-overline mb-5">{t('ui.candidate_dashboard.final_exams')}</p>
              <ProgressRing pct={Math.round(finalStats.avgScore)} size={150} stroke={13} color="#d97706" />
              <p className="mt-4 text-sm text-stone-400">
                {t('ui.candidate_dashboard.sessions_count')}: <span className="font-bold text-stone-700">{finalStats.count}</span>
              </p>
              {canAccessLearning && hasQuestions && (
                <Link to="/quiz?chapter=final_exam" className="cand-btn cand-btn-primary mt-5">
                  {t('ui.candidate_dashboard.final_exams')}
                  <svg className="h-4 w-4 rtl:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2}><path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" /></svg>
                </Link>
              )}
            </div>
          </div>

          {/* ═══ 5 · Per-Chapter Stats — opens in a dialog ═══ */}
          <button
            type="button"
            onClick={() => setShowStats(true)}
            className="cand-lift cand-enter cand-d9 flex w-full items-center justify-between gap-4 rounded-[2rem] bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] p-6 text-start text-white shadow-[0_18px_40px_rgba(234,88,12,0.32)] transition sm:p-8"
          >
            <div className="flex items-center gap-4">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/20 text-white backdrop-blur-sm">
                <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 3v18h18" /><path d="M18 17V9M13 17V5M8 17v-3" />
                </svg>
              </span>
              <div>
                <p className="text-lg font-extrabold">{t('ui.candidate_dashboard.show_results')}</p>
                <p className="text-xs text-white/80">{t('ui.candidate_dashboard.per_chapter_stats')}</p>
              </div>
            </div>
            <svg className="h-6 w-6 shrink-0 text-white rtl:rotate-180" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18l6-6-6-6" /></svg>
          </button>

          <Modal show={showStats} onClose={() => setShowStats(false)} maxWidth="2xl">
            <div className="p-6 sm:p-8">
              <div className="mb-6 flex items-center justify-between gap-3">
                <h3 className="cand-display text-2xl">{t('ui.candidate_dashboard.per_chapter_stats')}</h3>
                <button type="button" onClick={() => setShowStats(false)} aria-label={t('ui.notifications.close', 'Fermer')}
                  className="rounded-full p-1.5 text-stone-400 transition hover:bg-stone-100 hover:text-stone-700">
                  <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="grid max-h-[65vh] grid-cols-2 gap-8 overflow-y-auto sm:grid-cols-3">
                {perChapterStats.map((ch) => (
                  <div key={ch.key} className="flex flex-col items-center text-center">
                    <ProgressRing pct={Math.round(ch.avgScore)} size={110} stroke={10} color="#c2410c" label={ch.label} />
                    <p className="mt-2 text-xs text-stone-400">{ch.count} {t('ui.candidate_dashboard.sessions_count').toLowerCase()}</p>
                  </div>
                ))}
              </div>
            </div>
          </Modal>

          {/* ═══ 6 · Help Card ═══ */}
          <section className="cand-card-dark cand-grain cand-enter cand-d9 flex flex-col justify-between gap-6 p-8 sm:flex-row sm:items-center sm:p-10">
            <div className="space-y-2">
              <h4 className="cand-display text-xl" style={{ color: '#fef7ee' }}>{t('ui.candidate_dashboard.need_help')}</h4>
              <p className="text-sm leading-relaxed text-stone-400">{t('ui.candidate_dashboard.need_help_body')}</p>
            </div>
            <button type="button" className="cand-btn cand-btn-dark shrink-0">
              {t('ui.candidate_dashboard.contact_school')}
            </button>
          </section>

        </div>
      </div>
    </AppLayout>
  );
}
