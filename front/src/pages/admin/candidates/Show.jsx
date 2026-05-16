import { useState, useEffect, useCallback } from 'react';
import { Link, useParams, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import { SkeletonDetail } from '@/components/ui/Skeleton';
import api from '@/lib/api';
import { parseApiDate } from '@/lib/datetime';

function ProgressCircle({ value, size = 104, strokeWidth = 12 }) {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const pct = Math.min(Math.max(value, 0), 100);
  const offset = circumference - (pct / 100) * circumference;
  const color = pct >= 70 ? '#059669' : pct >= 50 ? '#d97706' : '#dc2626';
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke="#e2e8f0" strokeWidth={strokeWidth} />
      <circle cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={strokeWidth}
        strokeLinecap="round" strokeDasharray={circumference} strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
        style={{ transition: 'stroke-dashoffset 0.8s ease' }} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle"
        className="text-lg font-extrabold" fill="#0f172a" style={{ fontSize: '1.25rem', fontWeight: 800 }}>
        {pct.toFixed(0)}%
      </text>
    </svg>
  );
}

export default function CandidatesShow() {
  const { t } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const { id } = useParams();
  const location = useLocation();
  const navigate = useNavigate();
  const [data, setData] = useState(null);
  const flash = location.state?.flash || null;

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  const fetchData = () => api.get(`${apiBasePath}/candidates/${id}`).then(setData);

  useEffect(() => { fetchData(); }, [id]);

  const handleBack = useCallback(() => {
    if (window.history.length > 1) {
      navigate(-1);
      return;
    }

    navigate(`${adminBasePath}/candidates`, { replace: true });
  }, [adminBasePath, navigate]);

  if (!data) return <AppLayout><div className="py-8"><div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8"><SkeletonDetail /></div></div></AppLayout>;
  const { candidate, quizSessions = [], examSchedules = [], averageQuizScore = 0 } = data;

  const statusLabel = candidate.status === 'active' ? t('ui.admin_candidates.status_active') : t('ui.admin_candidates.status_inactive');
  const statusColor = candidate.status === 'active' ? 'emerald' : 'slate';

  return (
    <AppLayout flash={flash}>
      <div className="py-6">
        <div className="mx-auto max-w-6xl space-y-5 px-4 sm:px-6 lg:px-8">
          {/* Candidate identity card */}
          <div className="panel p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="candidate-avatar candidate-avatar-feature" style={{ overflow: 'hidden', padding: 0 }}>
                  {candidate.profile_avatar_url ? (
                    <img src={candidate.profile_avatar_url} alt={candidate.name} style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                  ) : (
                    candidate.name?.charAt(0)?.toUpperCase()
                  )}
                </div>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-xl font-extrabold text-slate-950">{candidate.name}</h3>
                    <span className={`status-pill status-pill-${statusColor}`}>{statusLabel}</span>
                  </div>
                  <p className="text-sm text-slate-500">{candidate.email}</p>
                  {candidate.phone && <p className="text-sm text-slate-500">{candidate.phone}</p>}
                  <p className="text-sm text-slate-500">{candidate.auto_school_name || t('ui.admin_candidates.school')}</p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Link to={`${adminBasePath}/candidates/${id}/edit`} className="btn-neutral">{t('ui.admin_candidates.edit')}</Link>
                <button type="button" onClick={handleBack} className="btn-ghost">
                  {t('ui.admin_candidates.back')}
                </button>
              </div>
            </div>
          </div>

          {/* Stats row with progress circle */}
          <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <div className="panel-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{t('ui.admin_candidates.registration')}</p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">
                {candidate.registered_at ? parseApiDate(candidate.registered_at)?.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
              </p>
            </div>
            <div className="panel-muted p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{t('ui.admin_candidates.quizzes_taken')}</p>
              <p className="mt-2 text-lg font-extrabold text-slate-900">{candidate.quiz_sessions_count ?? 0}</p>
            </div>
            {/* Donut progress circle */}
            <div className="panel-muted flex flex-col items-center justify-center px-5 py-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.2em] text-slate-400">{t('ui.admin_candidates.average_quiz_score')}</p>
              <ProgressCircle value={Number(averageQuizScore)} />
            </div>
          </div>

          {/* Exam schedules */}
          {examSchedules.length > 0 && (
            <div className="panel space-y-4 p-5 sm:p-6">
              <p className="kicker">Examens planifiés</p>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {examSchedules.map((exam) => {
                  const parsedDate = parseApiDate(exam.exam_date);
                  const formattedDate = parsedDate
                    ? parsedDate.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
                    : exam.exam_date;
                  const statusColors = {
                    passed: 'status-pill-emerald',
                    failed: 'status-pill-rose',
                    cancelled: 'status-pill-slate',
                    scheduled: 'status-pill-blue',
                  };
                  return (
                    <div key={exam.id} className="flex items-start justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                      <div>
                        <p className="text-sm font-extrabold text-slate-900">{formattedDate}</p>
                        {exam.note && <p className="mt-1 text-xs text-slate-500">{exam.note}</p>}
                      </div>
                      <span className={`status-pill ${statusColors[exam.status] ?? 'status-pill-slate'}`}>
                        {exam.status}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quiz history - full width */}
          <div className="panel space-y-4 p-5 sm:p-6">
            <p className="kicker">{t('ui.admin_candidates.quiz_history')}</p>
            {quizSessions.length > 0 ? (
              <>
                {/* Chapter quizzes */}
                {quizSessions.filter(s => s.question_category !== 'final_exam').length > 0 && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Chapitres</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {quizSessions.filter(s => s.question_category !== 'final_exam').map((session, i) => {
                        const pct = session.total_questions > 0 ? Math.round((session.score / session.total_questions) * 100) : 0;
                        return (
                          <div key={i} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3.5">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{session.score} / {session.total_questions}</p>
                              <p className="text-xs text-slate-500">{session.question_category}</p>
                              <p className="text-xs text-slate-400">{session.completed_at ? parseApiDate(session.completed_at)?.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</p>
                            </div>
                            <span className={`status-pill status-pill-${pct >= 70 ? 'emerald' : pct >= 50 ? 'amber' : 'rose'}`}>{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
                {/* Final exam quizzes */}
                {quizSessions.filter(s => s.question_category === 'final_exam').length > 0 && (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400 mt-4">Examen Final</p>
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {quizSessions.filter(s => s.question_category === 'final_exam').map((session, i) => {
                        const pct = session.total_questions > 0 ? Math.round((session.score / session.total_questions) * 100) : 0;
                        return (
                          <div key={i} className="flex items-center justify-between gap-3 rounded-2xl border border-amber-100 bg-amber-50/60 p-3.5">
                            <div>
                              <p className="text-sm font-semibold text-slate-900">{session.score} / {session.total_questions}</p>
                              <p className="text-xs text-slate-400">{session.completed_at ? parseApiDate(session.completed_at)?.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''}</p>
                            </div>
                            <span className={`status-pill status-pill-${pct >= 70 ? 'emerald' : pct >= 50 ? 'amber' : 'rose'}`}>{pct}%</span>
                          </div>
                        );
                      })}
                    </div>
                  </>
                )}
              </>
            ) : (
              <p className="text-sm text-slate-500">{t('ui.admin_candidates.empty_quiz_history')}</p>
            )}
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
