import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';

const POPUP_SHOWN_KEY = 'driving_notification_shown';
const fmt = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;

export default function DrivingSessionPopup({ forceOpen = false, onForceClose }) {
  const { t, i18n } = useTranslation();
  const [visible, setVisible] = useState(() => !sessionStorage.getItem(POPUP_SHOWN_KEY));
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (forceOpen) { setVisible(true); setLoading(true); }
  }, [forceOpen]);

  useEffect(() => {
    if (!visible) return;
    api.get('/candidate/dashboard')
      .then((data) => {
        if (data?.nextDrivingSession) {
          setSession(data.nextDrivingSession);
        } else {
          setVisible(false);
          sessionStorage.setItem(POPUP_SHOWN_KEY, '1');
        }
      })
      .catch(() => setVisible(false))
      .finally(() => setLoading(false));
  }, [visible]);

  const handleDismiss = () => {
    setVisible(false);
    sessionStorage.setItem(POPUP_SHOWN_KEY, '1');
    onForceClose?.();
  };

  if (!visible || loading || !session) return null;

  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const [y, m, d] = (session.date || '').split('-').map(Number);
  const formattedDate = (y && m && d)
    ? new Date(y, m - 1, d).toLocaleDateString(locale, { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' })
    : session.date;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={handleDismiss} />

      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/60">
        <button
          onClick={handleDismiss}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label={t('ui.notifications.close')}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Icon (car) */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M5 13l1.6-4.8A2 2 0 0 1 8.5 7h7a2 2 0 0 1 1.9 1.2L19 13" />
            <path d="M4 13h16v4a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1H7v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />
            <path d="M7.5 15.5h.01" /><path d="M16.5 15.5h.01" />
          </svg>
        </div>

        <div className="mt-4 text-center">
          <h3 className="text-lg font-bold text-slate-900">{t('ui.notifications.driving_title')}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">{t('ui.notifications.driving_message')}</p>
          <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3">
            <p className="text-base font-bold capitalize text-amber-700">{formattedDate}</p>
            <p className="text-sm font-semibold text-amber-600">{fmt(session.start_min)} – {fmt(session.end_min)}</p>
            {session.car_name && <p className="mt-1 text-xs font-medium text-amber-600/80">{t('ui.notifications.driving_car', { name: session.car_name })}</p>}
          </div>
          <p className="mt-3 text-sm text-slate-500">{t('ui.notifications.driving_prepare')}</p>
        </div>

        <button
          onClick={handleDismiss}
          className="mt-6 w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-amber-500/25 transition hover:shadow-xl hover:shadow-amber-500/30"
        >
          {t('ui.notifications.understood')}
        </button>
      </div>
    </div>
  );
}
