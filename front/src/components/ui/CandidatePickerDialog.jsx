import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import Modal from '@/components/ui/Modal';
import api from '@/lib/api';
import { parseApiDate } from '@/lib/datetime';

export function CandidateAvatar({ url, name, size = 'h-11 w-11' }) {
  if (url) {
    return <img src={url} alt={name} className={`${size} shrink-0 rounded-full object-cover ring-1 ring-slate-200`} />;
  }
  return (
    <div className={`${size} flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#fbd38d] to-[#ea580c] text-sm font-bold text-white`}>
      {name?.charAt(0)?.toUpperCase() || '?'}
    </div>
  );
}

function TypeBadge({ type, t }) {
  return (
    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${type === 'conduite' ? 'bg-amber-100 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>
      {t(`ui.admin_candidates.type_${type || 'code'}`)}
    </span>
  );
}

const EXAM_STATUS_PILL = {
  passed: 'status-pill-emerald',
  failed: 'status-pill-rose',
  cancelled: 'status-pill-slate',
  scheduled: 'status-pill-blue',
};

/** Compact profile card shown on top of a dialog (no navigation, no new tab).
 *  `onPick` is optional — omit it for a view-only preview. */
export function CandidatePreview({ preview, locale, onClose, onPick }) {
  const { t } = useTranslation();
  const { c, loading, data } = preview;
  const cand = data?.candidate;
  const avatar = cand?.profile_avatar_url ?? c.profile_avatar_url;
  const status = cand?.status;
  const avg = Number(data?.averageQuizScore ?? 0);
  const avgColor = avg >= 70 ? 'text-emerald-600' : avg >= 50 ? 'text-amber-600' : 'text-rose-600';
  const fmtDate = (v, withTime = false) => {
    const d = parseApiDate(v);
    return d
      ? d.toLocaleDateString(locale, { day: '2-digit', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) })
      : '—';
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4" onClick={onClose}>
      <div className="absolute inset-0 bg-slate-900/70 backdrop-blur-sm" />
      <div
        className="relative max-h-[88vh] w-full max-w-md overflow-y-auto rounded-2xl bg-white shadow-2xl ring-1 ring-black/5"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 p-5">
          <div className="flex min-w-0 items-center gap-3">
            <CandidateAvatar url={avatar} name={c.name} size="h-14 w-14" />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="truncate text-lg font-extrabold text-slate-900">{c.name}</h3>
                {status && (
                  <span className={`status-pill status-pill-${status === 'active' ? 'emerald' : 'slate'}`}>
                    {t(`ui.admin_candidates.status_${status === 'active' ? 'active' : 'inactive'}`)}
                  </span>
                )}
              </div>
              {c.email && <p className="truncate text-sm text-slate-500">{c.email}</p>}
              {cand?.phone && <p className="truncate text-sm text-slate-500">{cand.phone}</p>}
            </div>
          </div>
          <button type="button" onClick={onClose} aria-label={t('ui.common.cancel')}
            className="shrink-0 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Body */}
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <div className="h-7 w-7 animate-spin rounded-full border-4 border-amber-500 border-t-transparent" />
          </div>
        ) : (
          <div className="space-y-4 p-5">
            <div className="flex flex-wrap items-center gap-2">
              <TypeBadge type={c.account_type} t={t} />
              {cand?.auto_school_name && <span className="text-xs text-slate-500">{cand.auto_school_name}</span>}
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('ui.admin_candidates.registration')}</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">{fmtDate(cand?.registered_at)}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('ui.admin_candidates.quizzes_taken')}</p>
                <p className="mt-1 text-sm font-extrabold text-slate-900">{cand?.quiz_sessions_count ?? 0}</p>
              </div>
              <div className="rounded-2xl bg-slate-50 p-3">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">{t('ui.admin_candidates.average_quiz_score')}</p>
                <p className={`mt-1 text-sm font-extrabold ${avgColor}`}>{avg.toFixed(0)}%</p>
              </div>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{t('ui.admin_candidates.scheduled_exams')}</p>
              {data?.examSchedules?.length ? (
                <div className="space-y-2">
                  {data.examSchedules.map((exam) => (
                    <div key={exam.id} className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50/80 p-3">
                      <p className="text-sm font-bold text-slate-900">{fmtDate(exam.exam_date, true)}</p>
                      <span className={`status-pill ${EXAM_STATUS_PILL[exam.status] ?? 'status-pill-slate'}`}>{exam.status}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-slate-400">{t('ui.admin_candidates.no_scheduled_exams')}</p>
              )}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center gap-3 border-t border-slate-100 p-4">
          {onPick && <button type="button" onClick={onPick} className="btn-admin-entry flex-1">{t('ui.admin_candidates.pick_this')}</button>}
          <button type="button" onClick={onClose} className={onPick ? 'btn-ghost' : 'btn-admin-entry flex-1'}>{t('ui.admin_candidates.back')}</button>
        </div>
      </div>
    </div>
  );
}

/** Dialog to pick a candidate (avatar + name + type), clickable rows. */
export default function CandidatePickerDialog({ open, onClose, candidates, selectedId, onSelect }) {
  const { t, i18n } = useTranslation();
  const { apiBasePath } = useAuth();
  const [q, setQ] = useState('');
  const [preview, setPreview] = useState(null);
  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const needle = q.trim().toLowerCase();

  // Clicking the photo opens a compact profile card on top of this picker —
  // no navigation, no new tab; closing it drops back into the list as-is.
  const openPreview = (e, c) => {
    e.stopPropagation();
    setPreview({ c, loading: true, data: null });
    api.get(`${apiBasePath}/candidates/${c.id}`)
      .then((data) => setPreview((p) => (p && p.c.id === c.id ? { ...p, loading: false, data } : p)))
      .catch(() => setPreview((p) => (p && p.c.id === c.id ? { ...p, loading: false } : p)));
  };

  const pickFromPreview = () => {
    const c = preview?.c;
    setPreview(null);
    if (c) { onSelect(c); onClose(); }
  };

  const filtered = needle
    ? candidates.filter((c) => c.name.toLowerCase().includes(needle) || (c.email || '').toLowerCase().includes(needle))
    : candidates;

  return (
    <Modal show={open} onClose={onClose} maxWidth="lg">
      <div className="p-5">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h3 className="text-lg font-bold text-slate-900">{t('ui.admin_exams.select_candidate')}</h3>
          <button type="button" onClick={onClose} aria-label={t('ui.common.cancel')}
            className="rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700">
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={t('ui.admin_candidates.search_placeholder')}
          className="mb-3 w-full rounded-xl border border-slate-200 px-4 py-2.5 text-sm text-slate-800 outline-none transition focus:border-amber-400 focus:ring-2 focus:ring-amber-100"
          autoFocus
        />
        <div className="max-h-[55vh] space-y-2 overflow-y-auto">
          {filtered.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-400">{t('ui.admin_candidates.empty')}</p>
          ) : filtered.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => { onSelect(c); onClose(); }}
              className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-start transition ${
                selectedId === c.id ? 'border-amber-300 bg-amber-50' : 'border-slate-200 bg-white hover:border-amber-200 hover:bg-amber-50/40'
              }`}
            >
              <span
                role="button"
                tabIndex={0}
                onClick={(e) => openPreview(e, c)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') openPreview(e, c); }}
                className="shrink-0 cursor-pointer rounded-full transition hover:ring-2 hover:ring-amber-300"
                title={t('ui.admin_candidates.view_profile', 'Voir le profil complet')}
              >
                <CandidateAvatar url={c.profile_avatar_url} name={c.name} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <p className="truncate font-semibold text-slate-800">{c.name}</p>
                  <TypeBadge type={c.account_type} t={t} />
                </div>
                {c.email && <p className="truncate text-xs text-slate-400">{c.email}</p>}
              </div>
              {c.has_scheduled && <span className="shrink-0 text-[11px] font-semibold text-orange-500">{t('ui.admin_exams.already_scheduled')}</span>}
            </button>
          ))}
        </div>
      </div>

      {preview && (
        <CandidatePreview preview={preview} locale={locale} onClose={() => setPreview(null)} onPick={pickFromPreview} />
      )}
    </Modal>
  );
}
