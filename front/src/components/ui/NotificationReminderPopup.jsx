import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import api from '@/lib/api';

const SEEN_KEY = 'admin-notif-reminder-seen';

/**
 * School-admin login nudge: once per session, if the admin has unread
 * notifications, a small popup reminds them to check the bell.
 *  • Yields to the exam-result follow-up popup (more actionable) — if there are
 *    pending follow-ups this session, the reminder is suppressed so only one
 *    login popup shows.
 *  • "View" opens the topbar bell dropdown via a window event.
 */
export default function NotificationReminderPopup() {
  const { t } = useTranslation();
  const { apiBasePath } = useAuth();
  const [count, setCount] = useState(0);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (sessionStorage.getItem(SEEN_KEY) === '1') return;
    let cancelled = false;
    (async () => {
      try {
        // Yield to the exam-result follow-up popup if it will show this session.
        const f = await api.get(`${apiBasePath}/exams/followups`);
        if (cancelled) return;
        if ((f?.followups || []).length > 0) { sessionStorage.setItem(SEEN_KEY, '1'); return; }
        const d = await api.get(`${apiBasePath}/notifications`);
        if (cancelled) return;
        sessionStorage.setItem(SEEN_KEY, '1');
        const unread = d?.unreadCount || 0;
        if (unread > 0) { setCount(unread); setShow(true); }
      } catch { /* ignore */ }
    })();
    return () => { cancelled = true; };
  }, [apiBasePath]);

  if (!show) return null;

  const close = () => setShow(false);
  const view = () => { window.dispatchEvent(new Event('massar:open-admin-notifications')); setShow(false); };

  return (
    <div className="fixed inset-0 z-[54] flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={close} />
      <div className="relative w-full max-w-sm animate-[slideUp_0.3s_ease-out] rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/60">
        <button onClick={close} aria-label={t('ui.admin_notifications.reminder_dismiss')}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600">
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>

        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.73 21a2 2 0 0 1-3.46 0" /></svg>
        </div>

        <div className="mt-4 text-center">
          <h3 className="text-lg font-bold text-slate-900">{t('ui.admin_notifications.reminder_title')}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.admin_notifications.reminder_message', { count })}</p>
        </div>

        <div className="mt-6 flex gap-3">
          <button onClick={close}
            className="flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-50">
            {t('ui.admin_notifications.reminder_dismiss')}
          </button>
          <button onClick={view}
            className="flex-1 rounded-2xl bg-gradient-to-r from-blue-600 to-blue-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-600/25 transition hover:shadow-xl">
            {t('ui.admin_notifications.reminder_view')}
          </button>
        </div>
      </div>
    </div>
  );
}
