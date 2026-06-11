import { useState, useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import AppLayout from '@/layouts/AppLayout';
import InputError from '@/components/ui/InputError';
import Calendar from '@/components/ui/Calendar';
import CandidatePickerDialog, { CandidateAvatar } from '@/components/ui/CandidatePickerDialog';
import api from '@/lib/api';

export default function ExamsCreate() {
  const { t, i18n } = useTranslation();
  const { adminBasePath, apiBasePath } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const presetCandidate = searchParams.get('candidate') || '';
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  // Came from a candidate's row → go back to the candidates list; otherwise to exams.
  const returnTo = presetCandidate ? `${adminBasePath}/candidates` : `${adminBasePath}/exams`;

  const [candidates, setCandidates] = useState([]);
  const [selected, setSelected] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [examDate, setExamDate] = useState('');
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [note, setNote] = useState('');
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  useEffect(() => {
    api.get(`${apiBasePath}/exams/create`).then((data) => {
      const list = data.candidates || [];
      setCandidates(list);
      if (presetCandidate) {
        const pre = list.find((c) => c.id === presetCandidate);
        if (pre) setSelected(pre);
      }
    });
  }, [apiBasePath, presetCandidate]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (!selected) nextErrors.user_id = [t('ui.admin_exams.select_candidate')];
    if (!examDate) nextErrors.exam_date = [t('ui.admin_exams.pick_date')];
    if (Object.keys(nextErrors).length) { setErrors(nextErrors); return; }

    setProcessing(true);
    setErrors({});
    try {
      await api.post(`${apiBasePath}/exams`, { user_id: selected.id, exam_date: examDate, note });
      navigate(returnTo, { state: { flash: { status: t('ui.flash.exam_created') } } });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  const dateLabel = examDate
    ? new Date(`${examDate}T00:00:00`).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
    : t('ui.admin_exams.pick_date');

  const header = (
    <div className="flex flex-wrap items-center justify-between gap-4">
      <div className="space-y-3">
        <p className="kicker">{t('ui.nav.exams')}</p>
        <h2 className="text-4xl font-extrabold tracking-tight text-slate-950">{t('ui.admin_exams.create_title')}</h2>
      </div>
      <Link to={returnTo} className="btn-ghost">{t('ui.common.back')}</Link>
    </div>
  );

  return (
    <AppLayout header={header}>
      <div className="py-10">
        <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="panel">
            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Candidate — clickable, opens a dialog with photos */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.candidate')}</label>
                <button
                  type="button"
                  onClick={() => setPickerOpen(true)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-start shadow-sm transition hover:border-amber-300"
                >
                  {selected ? (
                    <span className="flex min-w-0 items-center gap-3">
                      <CandidateAvatar url={selected.profile_avatar_url} name={selected.name} size="h-9 w-9" />
                      <span className="truncate font-semibold text-slate-800">{selected.name}</span>
                      <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${selected.account_type === 'conduite' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
                        {t(`ui.admin_candidates.type_${selected.account_type || 'code'}`)}
                      </span>
                    </span>
                  ) : (
                    <span className="text-sm text-slate-400">{t('ui.admin_exams.select_candidate')}</span>
                  )}
                  <svg className="h-5 w-5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9l6 6 6-6" /></svg>
                </button>
                <InputError messages={errors.user_id} className="mt-2" />
              </div>

              {/* Exam date — shadcn-style calendar */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.exam_date')}</label>
                <button
                  type="button"
                  onClick={() => setCalendarOpen((v) => !v)}
                  className="flex w-full items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-start shadow-sm transition hover:border-amber-300"
                >
                  <span className={examDate ? 'font-semibold capitalize text-slate-800' : 'text-sm text-slate-400'}>{dateLabel}</span>
                  <svg className="h-5 w-5 shrink-0 text-slate-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></svg>
                </button>
                {calendarOpen && (
                  <div className="mt-2">
                    <Calendar value={examDate} onChange={(d) => { setExamDate(d); setCalendarOpen(false); }} locale={locale} />
                  </div>
                )}
                <InputError messages={errors.exam_date} className="mt-2" />
              </div>

              {/* Note */}
              <div>
                <label className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.admin_exams.notes')}</label>
                <textarea name="note" value={note} onChange={(e) => setNote(e.target.value)} className="form-input-auth" rows="3" />
                <InputError messages={errors.note} className="mt-2" />
              </div>

              <div className="flex items-center gap-3">
                <button type="submit" disabled={processing} className="btn-admin-entry">{t('ui.admin_exams.submit')}</button>
                <Link to={returnTo} className="btn-ghost">{t('ui.common.cancel')}</Link>
              </div>
            </form>
          </div>
        </div>
      </div>

      <CandidatePickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        candidates={candidates}
        selectedId={selected?.id}
        onSelect={setSelected}
      />
    </AppLayout>
  );
}
