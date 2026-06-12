import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';

/** Shows once per session for a super admin when type-change requests are pending. */
export default function TypeRequestPopup() {
  const { t } = useTranslation();
  const { isSuperAdmin } = useAuth();
  const [count, setCount] = useState(0);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!isSuperAdmin) return;
    if (sessionStorage.getItem('type-requests-seen') === '1') return;
    api.get('/super-admin/notifications').then((data) => {
      const n = data.pendingCount || 0;
      if (n > 0) { setCount(n); setOpen(true); }
    }).catch(() => {});
  }, [isSuperAdmin]);

  const dismiss = () => { sessionStorage.setItem('type-requests-seen', '1'); setOpen(false); };
  const review = () => {
    dismiss();
    // Open the topbar notifications panel (see Topbar listener).
    window.dispatchEvent(new CustomEvent('massar:open-notifications'));
  };
  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={dismiss} />
      <div className="relative w-full max-w-sm animate-[slideUp_0.3s_ease-out] rounded-2xl bg-white p-6 text-center shadow-2xl">
        <h3 className="text-lg font-bold text-slate-900">{t('ui.notifications.pending_popup_title')}</h3>
        <p className="mt-2 text-sm text-slate-600">{t('ui.notifications.pending_popup_body', { count })}</p>
        <div className="mt-5 flex justify-center gap-3">
          <button onClick={dismiss} className="btn-ghost">{t('ui.notifications.later')}</button>
          <button onClick={review} className="btn-admin-entry">{t('ui.notifications.review')}</button>
        </div>
      </div>
    </div>
  );
}
