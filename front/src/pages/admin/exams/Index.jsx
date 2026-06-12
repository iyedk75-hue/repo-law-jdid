import { useState, useEffect, useMemo } from 'react';
import { Link, useSearchParams, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import AdminHero from '@/components/ui/AdminHero';
import { SkeletonTable } from '@/components/ui/Skeleton';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import { CandidateAvatar, CandidatePreview } from '@/components/ui/CandidatePickerDialog';
import api from '@/lib/api';

const STATUS_COLORS = {
  scheduled: 'bg-blue-500',
  passed: 'bg-emerald-500',
  failed: 'bg-red-500',
  cancelled: 'bg-slate-400',
};

const STATUS_PILL = {
  scheduled: 'bg-blue-50 text-blue-700 border-blue-200',
  passed: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  failed: 'bg-red-50 text-red-700 border-red-200',
  cancelled: 'bg-slate-100 text-slate-500 border-slate-200',
};

function getDaysInMonth(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getFirstDayOfMonth(year, month) {
  return new Date(year, month, 1).getDay();
}

export default function ExamsIndex() {
  const { t, i18n } = useTranslation();
  const { isSuperAdmin, adminBasePath, apiBasePath } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [flash, setFlash] = useState(location.state?.flash || null);
  const [exams, setExams] = useState([]);
  const [schools, setSchools] = useState([]);
  const [loading, setLoading] = useState(true);

  const today = new Date();
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDate, setSelectedDate] = useState(
    `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
  );
  const [dayDialogOpen, setDayDialogOpen] = useState(false);
  const [preview, setPreview] = useState(null);
  const previewLocale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';

  // Clicking an exam's avatar opens the same compact profile card as the picker.
  const openPreview = (exam) => {
    const c = {
      id: exam.user_id,
      name: exam.user_name,
      email: exam.user_email,
      profile_avatar_url: exam.user_avatar,
      account_type: exam.user_account_type,
    };
    setPreview({ c, loading: true, data: null });
    api.get(`${apiBasePath}/candidates/${exam.user_id}`)
      .then((data) => setPreview((p) => (p && p.c.id === c.id ? { ...p, loading: false, data } : p)))
      .catch(() => setPreview((p) => (p && p.c.id === c.id ? { ...p, loading: false } : p)));
  };

  const schoolId = searchParams.get('auto_school_id') || '';

  useEffect(() => { if (location.state?.flash) window.history.replaceState({}, ''); }, []);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams();
    if (schoolId) params.set('auto_school_id', schoolId);
    api.get(`${apiBasePath}/exams?${params}`).then((data) => {
      if (cancelled) return;
      setExams(data.exams?.data || data.exams || []);
      setSchools(data.schools || []);
      setLoading(false);
    }).catch(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [schoolId]);

  const handleDelete = async (id) => {
    if (!window.confirm(t('ui.common.delete_confirm'))) return;
    await api.delete(`${apiBasePath}/exams/${id}`);
    setExams((prev) => prev.filter((e) => e.id !== id));
    setFlash({ status: t('ui.flash.exam_deleted') });
  };

  // Group exams by date
  const examsByDate = useMemo(() => {
    const map = {};
    exams.forEach((ex) => {
      const d = ex.exam_date?.slice(0, 10);
      if (!d) return;
      if (!map[d]) map[d] = [];
      map[d].push(ex);
    });
    return map;
  }, [exams]);

  const agendaExams = useMemo(() => (examsByDate[selectedDate] || []), [examsByDate, selectedDate]);

  const daysInMonth = getDaysInMonth(viewYear, viewMonth);
  const firstDay = getFirstDayOfMonth(viewYear, viewMonth);
  const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;

  const MONTH_NAMES = [
    t('ui.admin_exams.month_jan'), t('ui.admin_exams.month_feb'), t('ui.admin_exams.month_mar'),
    t('ui.admin_exams.month_apr'), t('ui.admin_exams.month_may'), t('ui.admin_exams.month_jun'),
    t('ui.admin_exams.month_jul'), t('ui.admin_exams.month_aug'), t('ui.admin_exams.month_sep'),
    t('ui.admin_exams.month_oct'), t('ui.admin_exams.month_nov'), t('ui.admin_exams.month_dec'),
  ];
  const DAY_NAMES = [
    t('ui.admin_exams.day_sun'), t('ui.admin_exams.day_mon'), t('ui.admin_exams.day_tue'),
    t('ui.admin_exams.day_wed'), t('ui.admin_exams.day_thu'), t('ui.admin_exams.day_fri'),
    t('ui.admin_exams.day_sat'),
  ];

  const prevMonth = () => {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1); }
    else setViewMonth(m => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1); }
    else setViewMonth(m => m + 1);
  };
  const goToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDate(todayStr);
  };

  const formatSelectedDate = () => {
    const [, m, d] = selectedDate.split('-');
    return `${MONTH_NAMES[parseInt(m) - 1]} ${parseInt(d)}`;
  };

  return (
    <AppLayout flash={flash}>
      <div className="admin-pro-shell">
        <div className="admin-pro-wrap">
          <AdminHero
            kicker={t('ui.nav.exams')}
            title={t('ui.admin_exams.index_title')}
            intro={t('ui.admin_exams.index_intro')}
            className="!px-8 !py-9 sm:!py-10"
            contentClassName="gap-5"
            textClassName="space-y-2.5"
            titleClassName="text-3xl sm:text-4xl"
            introClassName="max-w-2xl text-[0.92rem]"
            sideContent={(
              <Link to={`${adminBasePath}/exams/create`} className="btn-admin-entry">
                {t('ui.admin_exams.add')}
              </Link>
            )}
          />

          {/* School filter (super admin only) */}
          {isSuperAdmin && schools.length > 0 && (
            <form className="flex flex-wrap items-center gap-3">
              <label className="text-sm font-semibold text-slate-600">{t('ui.admin_candidates.school')}</label>
              <Select
                name="auto_school_id"
                className="max-w-xs"
                value={schoolId}
                onChange={(nextValue) => {
                  const p = new URLSearchParams();
                  if (nextValue) p.set('auto_school_id', nextValue);
                  setSearchParams(p);
                }}
                options={[
                  { value: '', label: t('ui.admin_candidates.all_schools') },
                  ...schools.map((s) => ({ value: s.id, label: s.name })),
                ]}
              />
            </form>
          )}

          {loading ? <SkeletonTable rows={5} cols={4} /> : (
            <>

              {/* ── Calendar (full width) ── */}
              <div className="rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
                {/* Calendar header */}
                <div className="flex items-center justify-between px-6 py-5 border-b border-slate-100">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-widest text-amber-600">{t('ui.admin_exams.the_year')} {viewYear}</p>
                    <h3 className="text-3xl font-extrabold text-slate-900 mt-1">{MONTH_NAMES[viewMonth]}</h3>
                  </div>
                  <div className="flex items-center gap-2">
                    <button onClick={prevMonth} className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 transition-colors">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M15 18l-6-6 6-6"/></svg>
                    </button>
                    <button onClick={goToday} className="rounded-full border border-slate-200 px-4 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 transition-colors">{t('ui.admin_exams.today')}</button>
                    <button onClick={nextMonth} className="h-8 w-8 rounded-full border border-slate-200 flex items-center justify-center text-slate-500 hover:bg-slate-50 transition-colors">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4"><path d="M9 18l6-6-6-6"/></svg>
                    </button>
                  </div>
                </div>

                {/* Day names */}
                <div className="grid grid-cols-7 border-b border-slate-100">
                  {DAY_NAMES.map((d, i) => (
                    <div key={d} className={`py-3 text-center text-xs font-bold uppercase tracking-wider ${i === 5 ? 'text-amber-600' : 'text-slate-400'}`}>{d}</div>
                  ))}
                </div>

                {/* Day cells */}
                <div className="grid grid-cols-7">
                  {/* Empty cells for days before first of month */}
                  {Array.from({ length: firstDay }).map((_, i) => (
                    <div key={`empty-${i}`} className="h-16 border-b border-r border-slate-50 bg-slate-50/30 p-1 sm:h-24 sm:p-2">
                      <span className="text-sm text-slate-300">{getDaysInMonth(viewMonth === 0 ? viewYear - 1 : viewYear, viewMonth === 0 ? 11 : viewMonth - 1) - firstDay + i + 1}</span>
                    </div>
                  ))}
                  {/* Actual days */}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                    const dayExams = examsByDate[dateStr] || [];
                    const isToday = dateStr === todayStr;
                    const isSelected = dateStr === selectedDate;
                    return (
                      <div
                        key={day}
                        onClick={() => { setSelectedDate(dateStr); setDayDialogOpen(true); }}
                        className={`h-16 border-b border-r border-slate-100 p-1 cursor-pointer transition-all sm:h-24 sm:p-2
                          ${isSelected ? 'bg-blue-50/70 ring-1 ring-inset ring-blue-200' : 'hover:bg-slate-50/70'}`}
                      >
                        <div className="flex justify-center">
                          <span className={`flex h-8 w-8 items-center justify-center rounded-full text-sm font-bold transition-colors
                            ${isToday ? 'bg-blue-600 text-white shadow-sm' : isSelected ? 'text-blue-700' : 'text-slate-700'}`}>
                            {day}
                          </span>
                        </div>
                        {isToday && (
                          <p className="mt-0.5 text-center text-[9px] font-bold uppercase tracking-widest text-blue-500">{t('ui.admin_exams.today')}</p>
                        )}
                        {dayExams.length > 0 && (
                          <div className="mt-1 flex flex-wrap gap-1 justify-center">
                            {dayExams.slice(0, 4).map((ex) => (
                              <span key={ex.id} className={`h-2 w-2 rounded-full ${STATUS_COLORS[ex.status] || 'bg-slate-400'}`} />
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

            </>
          )}

          {/* ── Day dialog (opens when a calendar day is clicked) ── */}
          <Modal show={dayDialogOpen} onClose={() => setDayDialogOpen(false)} maxWidth="lg">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h4 className="text-lg font-bold text-slate-800">{formatSelectedDate()}</h4>
                <p className="mt-0.5 text-sm text-slate-400">
                  {agendaExams.length > 0
                    ? `${agendaExams.length} ${t('ui.admin_exams.event_label')}`
                    : t('ui.admin_exams.no_events')}
                </p>
              </div>
              <button type="button" onClick={() => setDayDialogOpen(false)} aria-label={t('ui.common.cancel')}
                className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
                <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto divide-y divide-slate-100">
              {agendaExams.length === 0 ? (
                <div className="flex flex-col items-center justify-center gap-3 p-12 text-slate-300">
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="h-12 w-12"><rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>
                  <p className="text-sm text-slate-400">{t('ui.admin_exams.no_events')}</p>
                </div>
              ) : (
                agendaExams.map((exam) => (
                  <div key={exam.id} className="flex items-start gap-3 px-5 py-4 hover:bg-slate-50/50 transition-colors">
                    <span className={`mt-1 w-1 shrink-0 rounded-full self-stretch min-h-[3.5rem] ${STATUS_COLORS[exam.status] || 'bg-slate-300'}`} />
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={() => openPreview(exam)}
                      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openPreview(exam); }}
                      className="shrink-0 cursor-pointer rounded-full transition hover:ring-2 hover:ring-amber-300"
                      title={t('ui.admin_candidates.view_profile', 'Voir le profil complet')}
                    >
                      <CandidateAvatar url={exam.user_avatar} name={exam.user_name} size="h-12 w-12" />
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="font-bold text-slate-900 truncate">{exam.user_name}</p>
                        <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_PILL[exam.status] || 'bg-slate-100 text-slate-500 border-slate-200'}`}>
                          {t(`ui.admin_exams.status_${exam.status}`)}
                        </span>
                      </div>
                      {exam.user_email && (
                        <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-slate-500">
                          <svg className="h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></svg>
                          <span className="truncate">{exam.user_email}</span>
                        </p>
                      )}
                      {exam.user_phone && (
                        <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs text-slate-500">
                          <svg className="h-3.5 w-3.5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
                          <span className="truncate" dir="ltr">{exam.user_phone}</span>
                        </p>
                      )}
                      {exam.note && <p className="mt-1 truncate text-xs text-slate-400">{exam.note}</p>}
                    </div>
                    <div className="flex flex-col gap-1 shrink-0">
                      <Link to={`${adminBasePath}/exams/${exam.id}/edit`} className="btn-neutral text-xs px-2.5 py-1 text-center">{t('ui.common.edit')}</Link>
                      <button onClick={() => handleDelete(exam.id)} className="btn-danger text-xs px-2.5 py-1">{t('ui.common.delete')}</button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </Modal>

          {preview && (
            <CandidatePreview preview={preview} locale={previewLocale} onClose={() => setPreview(null)} />
          )}
        </div>
      </div>
    </AppLayout>
  );
}
