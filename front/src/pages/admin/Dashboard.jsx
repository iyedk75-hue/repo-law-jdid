import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonDashboard } from '@/components/ui/Skeleton';
import { parseApiDate, hasExplicitTime } from '@/lib/datetime';
import api from '@/lib/api';
import KpiTile from '@/components/charts/KpiTile';
import MiniArea from '@/components/charts/MiniArea';
import Donut from '@/components/charts/Donut';
import { CHART_VAR, OUTCOME_VAR } from '@/components/charts/palette';

const MONTH_LABELS = ['NOV', 'DEC', 'JAN', 'FEB', 'MAR', 'APR'];
const OUTCOME_KEYS = ['scheduled', 'passed', 'failed', 'cancelled'];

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

function ExamCard({ exam, locale, actionTo, actionLabel, t }) {
  const displayName = exam?.userName || '-';
  const avatarInitial = displayName.charAt(0).toUpperCase();
  const isWarning = /attention|attent|urgent|retard/i.test((exam?.note || '').toLowerCase());

  const parsedDate = parseApiDate(exam?.examDate);
  let formattedDate = exam?.examDate || '-';
  if (parsedDate) {
    formattedDate = hasExplicitTime(exam?.examDate)
      ? parsedDate.toLocaleString(locale, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      : parsedDate.toLocaleDateString(locale, { year: 'numeric', month: '2-digit', day: '2-digit' });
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
          <p className="admin-pro-exam-note">{exam?.note || t('ui.admin_dashboard.exam_scheduled_note')}</p>
        </div>
      </div>
      <div className="admin-pro-exam-meta-row">
        <p className="admin-pro-exam-date">{formattedDate}</p>
        <span className={`admin-pro-exam-badge ${isWarning ? 'admin-pro-badge-warning' : 'admin-pro-badge-ok'}`}>
          {isWarning ? t('ui.admin_dashboard.exam_attention') : t('ui.admin_dashboard.exam_confirmed')}
        </span>
      </div>
      {actionTo && <Link to={actionTo} className="admin-pro-row-action w-full justify-center">{actionLabel}</Link>}
    </article>
  );
}

export default function AdminDashboard() {
  const { t, i18n } = useTranslation();
  const { user, isSuperAdmin, adminBasePath, apiBasePath } = useAuth();
  const [data, setData] = useState(null);
  const [outcomes, setOutcomes] = useState(null);
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const hydrateDashboardAvatars = async (dashboardData) => {
      const recent = dashboardData?.recentCandidates ?? [];
      const exams = dashboardData?.upcomingExamHighlights ?? [];
      const normalizeName = (value) => (value || '').trim().toLocaleLowerCase();
      const hasMissingAvatar = recent.some((c) => !c.profile_avatar_url);
      const hasMissingExamAvatar = exams.some((e) => !e.profile_avatar_url);
      if (!hasMissingAvatar && !hasMissingExamAvatar) return dashboardData;
      try {
        const candidatesResponse = await api.get(`${apiBasePath}/candidates?page=1`);
        const rows = candidatesResponse?.candidates?.data ?? candidatesResponse?.candidates ?? [];
        const avatarById = new Map(rows.filter((r) => r?.id).map((r) => [r.id, r.profile_avatar_url || null]));
        const avatarByName = new Map(rows.filter((r) => r?.name).map((r) => [normalizeName(r.name), r.profile_avatar_url || null]));
        return {
          ...dashboardData,
          recentCandidates: recent.map((c) => ({ ...c, profile_avatar_url: c.profile_avatar_url || avatarById.get(c.id) || null })),
          upcomingExamHighlights: exams.map((e) => ({
            ...e,
            profile_avatar_url: e.profile_avatar_url || avatarById.get(e.id) || avatarByName.get(normalizeName(e.userName)) || null,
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
    }).catch(() => { if (!cancelled) setLoading(false); });

    // Insights aggregations (both roles, scoped server-side).
    api.get(`${apiBasePath}/insights`).then((d) => { if (!cancelled) setInsights(d); }).catch(() => { if (!cancelled) setInsights(null); });

    // Exam-outcomes donut — school admin only (no super-admin exams endpoint).
    if (!isSuperAdmin) {
      api.get(`${apiBasePath}/exams`).then((d) => {
        if (cancelled) return;
        const rows = d?.exams?.data ?? d?.exams ?? [];
        const counts = { scheduled: 0, passed: 0, failed: 0, cancelled: 0 };
        rows.forEach((e) => { if (counts[e.status] != null) counts[e.status] += 1; });
        setOutcomes(counts);
      }).catch(() => { if (!cancelled) setOutcomes(null); });
    }

    return () => { cancelled = true; };
  }, [apiBasePath, isSuperAdmin]);

  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const recentCandidates = data?.recentCandidates ?? [];
  const upcomingExams = data?.upcomingExamHighlights ?? [];

  const candidateCount = isSuperAdmin ? recentCandidates.length : (data?.candidateCount ?? 0);
  const completedQuizzes = data?.quizSessionsCount ?? 0;
  const upcomingCount = upcomingExams.length;

  const registrations = useMemo(() => data?.registrationsByMonth ?? [0, 0, 0, 0, 0, 0], [data]);
  const monthLabels = data?.registrationMonthLabels ?? MONTH_LABELS;

  // Cumulative series (rising sparkline) + month-over-month delta.
  const cumulative = useMemo(() => {
    let run = 0;
    return registrations.map((v) => (run += v));
  }, [registrations]);
  const regDelta = useMemo(() => {
    const last = registrations[registrations.length - 1] ?? 0;
    const prev = registrations[registrations.length - 2] ?? 0;
    return prev > 0 ? (last - prev) / prev : null;
  }, [registrations]);

  const donutData = useMemo(() => {
    if (!outcomes) return [];
    return OUTCOME_KEYS.map((k) => ({
      key: k,
      label: t(`ui.admin_exams.status_${k}`),
      value: outcomes[k] || 0,
      color: OUTCOME_VAR[k],
    })).filter((d) => d.value > 0);
  }, [outcomes, t]);

  const k = insights?.kpis;
  const fmtPct = (v) => `${Math.round((v || 0) * 100)}%`;

  const quickLinks = isSuperAdmin
    ? [
      { to: `${adminBasePath}/questions`, label: t('ui.nav.questions') },
      { to: `${adminBasePath}/candidates`, label: t('ui.nav.candidates') },
      { to: `${adminBasePath}/auto-schools`, label: t('ui.nav.auto_schools') },
    ]
    : [
      { to: `${adminBasePath}/candidates`, label: t('ui.admin_dashboard.manage_candidates') },
      { to: `${adminBasePath}/exams`, label: t('ui.admin_dashboard.review_exams') },
    ];

  const exportCsv = () => {
    const lines = [['metric', 'value']];
    lines.push([t('ui.admin_dashboard.total_candidates'), String(candidateCount)]);
    if (!isSuperAdmin) {
      lines.push([t('ui.admin_dashboard.upcoming_exams_title'), String(upcomingCount)]);
      lines.push([t('ui.admin_dashboard.completed_quizzes'), String(completedQuizzes)]);
    }
    monthLabels.forEach((m, i) => lines.push([`${t('ui.admin_dashboard.registrations')} ${m}`, String(registrations[i] ?? 0)]));
    const csv = lines.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([`﻿${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'massar-dashboard.csv'; a.click();
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <AppLayout>
        <div className="py-8"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><SkeletonDashboard /></div></div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.admin_dashboard.kicker')}
            title={t('ui.admin_dashboard.title')}
            intro={t('ui.admin_dashboard.intro')}
            sideContent={(
              <div className="flex flex-col items-end gap-2">
                <div className="admin-pro-school-badge flex items-center gap-3 rounded-2xl border border-stone-200/60 bg-white/70 px-5 py-3 shadow-sm backdrop-blur-sm">
                  <svg className="h-8 w-8 text-stone-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                    <polyline points="9 22 9 12 15 12 15 22" />
                  </svg>
                  <div>
                    <p className="cand-overline" style={{ fontSize: '0.6rem' }}>{isSuperAdmin ? 'SUPER ADMIN' : 'AUTO-ECOLE'}</p>
                    <p className="text-sm font-bold text-stone-800">
                      {isSuperAdmin ? (user?.name || 'Super Admin') : (data?.schoolName || t('ui.admin_dashboard.unassigned_school'))}
                    </p>
                  </div>
                </div>
                <button onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-full border border-stone-300 bg-white/70 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-stone-600 transition hover:bg-white">
                  <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>
                  {t('ui.admin_dashboard.export')}
                </button>
              </div>
            )}
          />

          {/* ── KPI band ── */}
          <section className="chart-card">
            <div className="kpi-grid grid grid-cols-1 divide-y divide-stone-200/70 sm:grid-cols-2 sm:divide-x sm:divide-y-0 lg:grid-cols-4">
              <KpiTile
                num={1}
                label={t('ui.admin_dashboard.total_candidates')}
                value={(k?.candidates?.value ?? candidateCount).toLocaleString()}
                delta={k?.candidates?.delta ?? regDelta}
                spark={k?.candidates?.series ?? cumulative}
                color={CHART_VAR.c1}
                caption={t('ui.admin_dashboard.candidate_count_note')}
              />
              <KpiTile
                num={2}
                label={t('ui.admin_dashboard.avg_score')}
                value={fmtPct(k?.avg_score?.value)}
                delta={k?.avg_score?.delta}
                spark={k?.avg_score?.series ?? []}
                color={CHART_VAR.c3}
                caption={t('ui.admin_dashboard.avg_score_note')}
              />
              <KpiTile
                num={3}
                label={t('ui.admin_dashboard.completed_quizzes')}
                value={(k?.completed_quizzes?.value ?? completedQuizzes).toLocaleString()}
                delta={k?.completed_quizzes?.delta}
                spark={k?.completed_quizzes?.series ?? []}
                color={CHART_VAR.c2}
                caption={t('ui.admin_dashboard.completed_quizzes_note')}
              />
              <KpiTile
                num={4}
                label={t('ui.admin_dashboard.exams_passed')}
                value={(k?.exams_passed?.value ?? 0).toLocaleString()}
                delta={k?.exams_passed?.delta}
                spark={k?.exams_passed?.series ?? []}
                color={CHART_VAR.c4}
                caption={t('ui.admin_dashboard.exams_passed_note')}
              />
            </div>
          </section>

          {/* ── Charts row ── */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className={`chart-card p-5 ${isSuperAdmin ? 'lg:col-span-3' : 'lg:col-span-2'}`}>
              <div className="mb-2 flex items-baseline justify-between">
                <h3 className="text-lg font-bold tracking-tight text-stone-800">{t('ui.admin_dashboard.registration_rate')}</h3>
                <span className="font-mono text-[10px] uppercase tracking-[0.22em] text-stone-400">{t('ui.admin_dashboard.last_6_months')}</span>
              </div>
              <MiniArea data={registrations} labels={monthLabels} valueLabel={t('ui.admin_dashboard.registrations')} color={CHART_VAR.c1} />
            </div>

            {!isSuperAdmin && (
              <div className="chart-card p-5">
                <h3 className="mb-1 text-lg font-bold tracking-tight text-stone-800">{t('ui.admin_dashboard.exam_outcomes')}</h3>
                {donutData.length > 0 ? (
                  <Donut data={donutData} totalLabel={t('ui.nav.exams')} />
                ) : (
                  <p className="admin-pro-empty py-10 text-center">{t('ui.admin_dashboard.upcoming_exams_empty')}</p>
                )}
              </div>
            )}
          </section>

          {/* ── Analytics (insights) ── */}
          {/* ── Lists ── */}
          <section className="admin-pro-main-grid">
            <div className="admin-pro-panel admin-pro-candidates-panel">
              <div className="admin-pro-section-head">
                <h3 className="admin-pro-section-title">{t('ui.admin_dashboard.recent_candidates')}</h3>
                <Link to={`${adminBasePath}/candidates`} className="admin-pro-view-all">{t('ui.admin_dashboard.view_all')}</Link>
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
                      <ExamCard key={exam.id || index} exam={exam} locale={locale} t={t} actionTo={`${adminBasePath}/exams`} actionLabel={t('ui.admin_dashboard.view_candidate')} />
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
                  <span className="admin-pro-add-btn opacity-50 cursor-not-allowed" title={t('ui.admin_candidates.quota_reached')}>
                    {t('ui.admin_dashboard.add_candidate')}
                  </span>
                ) : (
                  <Link to={`${adminBasePath}/candidates/create`} className="admin-pro-add-btn">{t('ui.admin_dashboard.add_candidate')}</Link>
                )}
              </aside>
            </div>
          </section>
        </div>
      </div>
    </AppLayout>
  );
}
