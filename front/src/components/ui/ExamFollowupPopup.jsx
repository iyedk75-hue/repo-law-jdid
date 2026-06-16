import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';

const SEEN_KEY = 'exam-followup-seen';

/**
 * School-admin nudge: for each 'code' candidate whose scheduled exam was 24h+ ago,
 * asks "did this candidate pass?".
 *  • Yes → resolve {passed}: exam passed + candidate auto-promoted to conduite.
 *  • No  → confirm, then resolve {failed}: exam failed + candidate deactivated.
 * One server call per verdict; shown once per session; queues through all candidates.
 */
export default function ExamFollowupPopup() {
  const { t, i18n } = useTranslation();
  const { apiBasePath } = useAuth();
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const [queue, setQueue] = useState([]);
  const [idx, setIdx] = useState(0);
  const [busy, setBusy] = useState(false);
  const [confirmingNo, setConfirmingNo] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY) === '1') return;
    api.get(`${apiBasePath}/exams/followups`)
      .then((d) => setQueue(d?.followups || []))
      .catch(() => {});
  }, [apiBasePath]);

  const current = queue[idx];
  if (!current) return null;

  const dismissAll = () => { sessionStorage.setItem(SEEN_KEY, '1'); setQueue([]); };

  const advance = () => {
    setConfirmingNo(false);
    if (idx + 1 < queue.length) setIdx(idx + 1);
    else dismissAll();
  };

  const fmtDate = (s) => {
    const [y, m, d] = (s || '').split('-').map(Number);
    return (y && m && d)
      ? new Date(y, m - 1, d).toLocaleDateString(locale, { day: '2-digit', month: 'long', year: 'numeric' })
      : s;
  };

  const resolve = async (result) => {
    if (busy) return;
    setBusy(true);
    try { await api.post(`${apiBasePath}/exams/${current.exam_id}/followup`, { result }); } catch { /* ignore */ }
    setBusy(false);
    advance();
  };

  const handleYes = () => resolve('passed');
  const handleNo = () => setConfirmingNo(true);
  const confirmDeactivate = () => resolve('failed');

  return (
    <div className="fixed inset-0 z-[55] flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={dismissAll} />
      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/60">
        <button onClick={dismissAll} aria-label={t('ui.common.cancel')}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>

        {confirmingNo ? (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-red-50 text-red-600">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><path d="M12 9v4M12 17h.01" /></svg>
            </div>
            <div className="mt-4 text-center">
              <h3 className="text-lg font-bold text-slate-900">{t('ui.exam_followup.deactivate_confirm_title')}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.exam_followup.deactivate_confirm', { name: current.candidate_name })}</p>
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={() => setConfirmingNo(false)} disabled={busy}
                className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
                {t('ui.common.cancel')}
              </button>
              <button onClick={confirmDeactivate} disabled={busy}
                className="flex-1 rounded-2xl bg-gradient-to-r from-red-600 to-red-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-red-600/25 transition hover:shadow-xl disabled:opacity-60">
                {t('ui.exam_followup.deactivate_cta')}
              </button>
            </div>
          </>
        ) : (
          <>
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
              <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /><path d="m9 16 2 2 4-4" /></svg>
            </div>
            <div className="mt-4 text-center">
              <h3 className="text-lg font-bold text-slate-900">{t('ui.exam_followup.title')}</h3>
              <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.exam_followup.question', { name: current.candidate_name })}</p>
              <div className="mt-3 rounded-2xl bg-slate-50 px-4 py-3">
                <p className="text-base font-bold text-slate-900">{current.candidate_name}</p>
                <p className="text-sm text-slate-500">{t('ui.exam_followup.exam_date', { date: fmtDate(current.exam_date) })}</p>
              </div>
            </div>
            <div className="mt-6 flex gap-3">
              <button onClick={handleNo} disabled={busy}
                className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-60">
                {t('ui.exam_followup.no')}
              </button>
              <button onClick={handleYes} disabled={busy}
                className="flex-1 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:shadow-xl disabled:opacity-60">
                {t('ui.exam_followup.yes')}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
