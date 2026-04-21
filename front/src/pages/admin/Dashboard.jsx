import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonDashboard } from '@/components/ui/Skeleton';
import { parseApiDate, hasExplicitTime } from '@/lib/datetime';
import api from '@/lib/api';

const MONTH_LABELS = ['NOV', 'DEC', 'JAN', 'FEB', 'MAR', 'APR'];

function StatCard({ label, value, note, icon }) {
  return (
    <article className="admin-pro-metric-card">
      <div className="admin-pro-metric-head">
        <p className="admin-pro-metric-label">{label}</p>
        <span className="admin-pro-metric-icon" aria-hidden="true">{icon}</span>
      </div>
      <p className="admin-pro-metric-value">{value}</p>
      {note && <p className="admin-pro-metric-note">{note}</p>}
    </article>
  );
}

function PersonCard({ name, meta, sub, actionTo, actionLabel, avatarUrl }) {
  const displayName = name || '-';
  const avatarInitial = displayName.charAt(0).toUpperCase();

  return (
    <article className="admin-pro-candidate-row">
      <div className="admin-pro-candidate-avatar">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={displayName}
            className="admin-pro-candidate-avatar-image"
            loading="lazy"
            onError={(event) => {
              const fallback = event.currentTarget.parentElement?.querySelector('.admin-pro-candidate-avatar-fallback');
              if (fallback) fallback.classList.remove('hidden');
              event.currentTarget.remove();
            }}
          />
        ) : null}
        <span className={`admin-pro-candidate-avatar-fallback ${avatarUrl ? 'hidden' : ''}`} aria-hidden="true">{avatarInitial}</span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="admin-pro-candidate-name">{displayName}</p>
        <p className="admin-pro-candidate-meta">{meta}</p>
        {sub && <p className="admin-pro-candidate-sub">{sub}</p>}
      </div>
      {actionTo && <Link to={actionTo} className="admin-pro-row-action">{actionLabel}</Link>}
    </article>
  );
}

function ExamCard({ exam, locale, actionTo, actionLabel }) {
  const displayName = exam?.userName || '-';
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const isWarning = /attention|attent|urgent|retard/i.test((exam?.note || '').toLowerCase());

  const parsedDate = parseApiDate(exam?.examDate);
  let formattedDate = exam?.examDate || '-';
  if (parsedDate) {
    formattedDate = hasExplicitTime(exam?.examDate)
      ? parsedDate.toLocaleString(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
      })
      : parsedDate.toLocaleDateString(locale, {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      });
  }

  return (
    <article className={`admin-pro-exam-card ${isWarning ? 'admin-pro-exam-warning' : 'admin-pro-exam-ok'}`}>
      <div className="admin-pro-exam-head">
        <div className="admin-pro-exam-avatar">
          {exam?.profile_avatar_url ? (
            <img
              src={exam.profile_avatar_url}
              alt={displayName}
              className="admin-pro-exam-avatar-image"
              loading="lazy"
              onError={(event) => {
                const fallback = event.currentTarget.parentElement?.querySelector('.admin-pro-exam-avatar-fallback');
                if (fallback) fallback.classList.remove('hidden');
                event.currentTarget.remove();
              }}
            />
          ) : null}
          <span className={`admin-pro-exam-avatar-fallback ${exam?.profile_avatar_url ? 'hidden' : ''}`} aria-hidden="true">{avatarInitial}</span>
        </div>
        <div className="min-w-0 flex-1">
          <p className="admin-pro-exam-name">{displayName}</p>
          <p className="admin-pro-exam-note">{exam?.note || 'Scheduled exam'}</p>
        </div>
      </div>
      <div className="admin-pro-exam-meta-row">
        <p className="admin-pro-exam-date">{formattedDate}</p>
        <span className={`admin-pro-exam-badge ${isWarning ? 'admin-pro-badge-warning' : 'admin-pro-badge-ok'}`}>
          {isWarning ? 'Attention' : 'Confirmed'}
        </span>
      </div>
      {actionTo && <Link to={actionTo} className="admin-pro-row-action w-full justify-center">{actionLabel}</Link>}
    </article>
  );
}

function PerformanceCard({ monthlyData = [0,0,0,0,0,0], monthLabels = MONTH_LABELS }) {
  const maxVal = Math.max(...monthlyData, 1);
  const chartValues = monthlyData.map(v => Math.round((v / maxVal) * 99));
  const currentCount = monthlyData[monthlyData.length - 1] ?? 0;

  return (
    <article className="admin-pro-performance-card">
      <div className="admin-pro-performance-head">
        <p className="admin-pro-performance-kicker">Inscriptions par mois</p>
        <p className="admin-pro-performance-dot">Derniers 6 mois</p>
      </div>
      <div className="admin-pro-performance-body">
        <div>
          <h3 className="admin-pro-performance-title">Taux d'inscription</h3>
          <p className="admin-pro-performance-value">{currentCount}</p>
        </div>
        <div className="admin-pro-chart-grid">
          {chartValues.map((bar, index) => (
            <div key={monthLabels[index]} className="admin-pro-chart-item">
              <div className="admin-pro-chart-track">
                <div
                  className={`admin-pro-chart-fill ${index === chartValues.length - 1 ? 'admin-pro-chart-fill-active' : ''}`}
                  style={{ height: `${bar}%` }}
                />
              </div>
              <span className="admin-pro-chart-label">{monthLabels[index]}</span>
            </div>
          ))}
        </div>
      </div>
    </article>
  );
}

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const { user, isSuperAdmin, adminBasePath, apiBasePath } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const hydrateDashboardAvatars = async (dashboardData) => {
      const recent = dashboardData?.recentCandidates ?? [];
      const exams = dashboardData?.upcomingExamHighlights ?? [];

      const normalizeName = (value) => (value || '').trim().toLocaleLowerCase();

      const hasMissingAvatar = recent.some((candidate) => !candidate.profile_avatar_url);
      const hasMissingExamAvatar = exams.some((exam) => !exam.profile_avatar_url);
      if (!hasMissingAvatar && !hasMissingExamAvatar) return dashboardData;

      try {
        const candidatesResponse = await api.get(`${apiBasePath}/candidates?page=1`);
        const rows = candidatesResponse?.candidates?.data ?? candidatesResponse?.candidates ?? [];

        const avatarById = new Map(
          rows
            .filter((row) => row?.id)
            .map((row) => [row.id, row.profile_avatar_url || null])
        );
        const avatarByName = new Map(
          rows
            .filter((row) => row?.name)
            .map((row) => [normalizeName(row.name), row.profile_avatar_url || null])
        );

        return {
          ...dashboardData,
          recentCandidates: recent.map((candidate) => ({
            ...candidate,
            profile_avatar_url: candidate.profile_avatar_url || avatarById.get(candidate.id) || null,
          })),
          upcomingExamHighlights: exams.map((exam) => ({
            ...exam,
            profile_avatar_url:
              exam.profile_avatar_url ||
              avatarById.get(exam.id) ||
              avatarByName.get(normalizeName(exam.userName)) ||
              null,
          })),
        };
      } catch {
        return dashboardData;
      }
    };

    api.get(`${apiBasePath}/dashboard`).then(async (dashboardData) => {
      const hydrated = await hydrateDashboardAvatars(dashboardData);
      if (cancelled) return;
      setData(hydrated);
      setLoading(false);
    }).catch(() => {
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, [apiBasePath]);

  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const recentCandidates = data?.recentCandidates ?? [];
  const upcomingExams = data?.upcomingExamHighlights ?? [];

  const candidateCount = isSuperAdmin
    ? recentCandidates.length
    : (data?.candidateCount ?? 0);
  const completedQuizzes = data?.quizSessionsCount ?? 0;
  const upcomingCount = upcomingExams.length;

  const quickLinks = isSuperAdmin
    ? [
      { to: `${adminBasePath}/questions`, label: t('ui.nav.questions') },
      { to: `${adminBasePath}/candidates`, label: t('ui.nav.candidates') },
      { to: `${adminBasePath}/auto-schools`, label: t('ui.nav.auto_schools') },
    ]
    : [
      { to: `${adminBasePath}/candidates`, label: 'Manage Candidates' },
      { to: `${adminBasePath}/exams`, label: 'Review Exams' },
    ];

  if (loading) {
    return (
      <AppLayout>
        <div className="py-8">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <SkeletonDashboard />
          </div>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">

          {/* ═══ Hero Section ═══ */}
          <section className="cand-hero-bg relative px-8 py-12 sm:px-12 sm:py-16 cand-enter cand-d1">
            <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
              <div className="absolute -top-24 start-1/4 h-72 w-72 rounded-full bg-amber-300/20 blur-3xl" />
              <div className="absolute -bottom-16 end-1/6 h-56 w-56 rounded-full bg-orange-400/15 blur-3xl" />
            </div>
            <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-xl space-y-3">
                <p className="cand-overline">{t('ui.admin_dashboard.kicker')}</p>
                <h2 className="cand-display text-4xl sm:text-5xl">
                  {t('ui.admin_dashboard.title')}
                </h2>
                <p className="text-sm leading-relaxed" style={{ color: '#a8a29e' }}>
                  {t('ui.admin_dashboard.intro')}
                </p>
              </div>
              <div className="admin-pro-school-badge flex items-center gap-3 rounded-2xl border border-stone-200/60 bg-white/70 px-5 py-3 shadow-sm backdrop-blur-sm">
                <svg className="h-8 w-8 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>
                <div>
                  <p className="cand-overline" style={{ fontSize: '0.6rem' }}>
                    {isSuperAdmin ? 'SUPER ADMIN' : 'AUTO-ÉCOLE'}
                  </p>
                  <p className="text-sm font-bold text-stone-800">
                    {isSuperAdmin ? (user?.name || 'Super Admin') : (data?.schoolName || t('ui.admin_dashboard.unassigned_school'))}
                  </p>
                </div>
              </div>
            </div>
          </section>

          <section className="admin-pro-top-grid">
            <div className="admin-pro-metrics">
              <StatCard
                label={isSuperAdmin ? t('ui.admin_dashboard.question_count') : 'Total Candidates'}
                value={isSuperAdmin ? (data?.questionCount ?? 0) : candidateCount}
                note={isSuperAdmin ? t('ui.admin_dashboard.question_count_note') : t('ui.admin_dashboard.candidate_count_note')}
                icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="8" r="3" /><path d="M4 20a8 8 0 0 1 16 0" /><path d="m20 6 2 2-2 2" /><path d="m4 6-2 2 2 2" /></svg>}
              />
              <StatCard
                label={isSuperAdmin ? t('ui.nav.candidates') : 'Upcoming Exams'}
                value={isSuperAdmin ? recentCandidates.length : upcomingCount}
                note={isSuperAdmin ? t('ui.admin_dashboard.recent_candidates') : t('ui.admin_dashboard.upcoming_exams_title')}
                icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4" /><path d="M8 2v4" /><path d="M3 10h18" /></svg>}
              />
              {!isSuperAdmin && (
                <StatCard
                  label={t('ui.admin_dashboard.completed_quizzes')}
                  value={completedQuizzes}
                  note={t('ui.admin_dashboard.completed_quizzes_note')}
                  icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M9 11l3 3L22 4" /><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" /></svg>}
                />
              )}
            </div>
            <PerformanceCard
              monthlyData={data?.registrationsByMonth ?? [0,0,0,0,0,0]}
              monthLabels={data?.registrationMonthLabels ?? MONTH_LABELS}
            />
          </section>

          <section className="admin-pro-main-grid">
            <div className="admin-pro-panel admin-pro-candidates-panel">
              <div className="admin-pro-section-head">
                <h3 className="admin-pro-section-title">{t('ui.admin_dashboard.recent_candidates')}</h3>
                <Link to={`${adminBasePath}/candidates`} className="admin-pro-view-all">View All</Link>
              </div>
              <div className="admin-pro-candidate-list">
                {recentCandidates.length > 0 ? recentCandidates.map((candidate, index) => (
                  <PersonCard
                    key={candidate.id || index}
                    name={candidate.name || candidate.userName}
                    meta={candidate.email || t('ui.admin_dashboard.unassigned_school')}
                    sub={candidate.schoolName || data?.schoolName || t('ui.admin_dashboard.unassigned_school')}
                    avatarUrl={candidate.profile_avatar_url}
                    actionTo={`${adminBasePath}/candidates/${candidate.id}`}
                    actionLabel={t('ui.admin_dashboard.view_candidate')}
                  />
                )) : (
                  <p className="admin-pro-empty">{t('ui.admin_dashboard.recent_candidates_empty')}</p>
                )}
              </div>
            </div>

            <div className="admin-pro-right-col">
              {!isSuperAdmin && (
                <div className="admin-pro-panel admin-pro-exams-panel">
                  <div className="admin-pro-section-head">
                    <h3 className="admin-pro-section-title">{t('ui.admin_dashboard.upcoming_exams_title')}</h3>
                  </div>
                  <div className="admin-pro-exam-stack">
                    {upcomingExams.length > 0 ? upcomingExams.slice(0, 3).map((exam, index) => (
                      <ExamCard
                        key={exam.id || index}
                        exam={exam}
                        locale={locale}
                        actionTo={`${adminBasePath}/exams`}
                        actionLabel={t('ui.admin_dashboard.view_candidate')}
                      />
                    )) : (
                      <p className="admin-pro-empty">{t('ui.admin_dashboard.upcoming_exams_empty')}</p>
                    )}
                  </div>
                </div>
              )}

              <aside className="admin-pro-panel admin-pro-quick-actions">
                <p className="kicker">{t('ui.admin_dashboard.quick_action')}</p>
                <div className="admin-pro-quick-list">
                  {quickLinks.map((item) => (
                    <Link key={item.to} to={item.to} className="admin-pro-quick-link">
                      <span>{item.label}</span>
                      <svg viewBox="0 0 20 20" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M7.3 4.3a1 1 0 0 1 1.4 0l5 5a1 1 0 0 1 0 1.4l-5 5a1 1 0 1 1-1.4-1.4L11.59 10 7.3 5.7a1 1 0 0 1 0-1.4Z" clipRule="evenodd" /></svg>
                    </Link>
                  ))}
                </div>
                {!isSuperAdmin && data?.schoolQuota && data.schoolQuota.current_candidates >= data.schoolQuota.max_candidates ? (
                  <span
                    className="admin-pro-add-btn opacity-50 cursor-not-allowed"
                    title={t('ui.admin_candidates.quota_reached')}
                  >
                    {t('ui.admin_dashboard.add_candidate')}
                  </span>
                ) : (
                  <Link to={`${adminBasePath}/candidates/create`} className="admin-pro-add-btn">
                    {t('ui.admin_dashboard.add_candidate')}
                  </Link>
                )}
              </aside>
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
