import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from '@/components/ui/Modal';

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

/** Dialog to pick a candidate (avatar + name + type), clickable rows. */
export default function CandidatePickerDialog({ open, onClose, candidates, selectedId, onSelect }) {
  const { t } = useTranslation();
  const [q, setQ] = useState('');
  const [lightbox, setLightbox] = useState(null);
  const needle = q.trim().toLowerCase();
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
                onClick={(e) => { if (c.profile_avatar_url) { e.stopPropagation(); setLightbox(c.profile_avatar_url); } }}
                className={c.profile_avatar_url ? 'cursor-zoom-in' : ''}
                title={c.profile_avatar_url ? t('ui.admin_candidates.view_photo', 'Voir la photo') : undefined}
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

      {lightbox && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-6" onClick={() => setLightbox(null)}>
          <img src={lightbox} alt="" className="max-h-[85vh] max-w-[90vw] rounded-2xl object-contain shadow-2xl" />
        </div>
      )}
    </Modal>
  );
}
