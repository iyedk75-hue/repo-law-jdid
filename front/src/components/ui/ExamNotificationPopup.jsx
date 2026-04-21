import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/api';
import { hasExplicitTime, parseApiDate } from '@/lib/datetime';

const POPUP_SHOWN_KEY = 'exam_notification_shown';

export default function ExamNotificationPopup({ forceOpen = false, onForceClose }) {
  const { t, i18n } = useTranslation();
  const [visible, setVisible] = useState(() => !sessionStorage.getItem(POPUP_SHOWN_KEY));
  const [examDate, setExamDate] = useState(null);
  const [showTime, setShowTime] = useState(false);
  const [loading, setLoading] = useState(true);

  // External trigger from notification bell
  useEffect(() => {
    if (forceOpen) {
      setVisible(true);
      setLoading(true);
    }
  }, [forceOpen]);

  useEffect(() => {
    if (!visible) return;
    api.get('/candidate/dashboard')
      .then((data) => {
        if (data?.nextExam?.exam_date) {
          setExamDate(parseApiDate(data.nextExam.exam_date));
          setShowTime(hasExplicitTime(data.nextExam.exam_date));
        } else {
          // No upcoming exam — don't show popup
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

  if (!visible || loading) return null;

  const locale = i18n.language === 'ar' ? 'ar-TN' : 'fr-FR';
  const formattedDate = examDate?.toLocaleDateString(locale, {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric',
  });
  const formattedTime = examDate?.toLocaleTimeString(locale, {
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={handleDismiss} />

      {/* Popup card */}
      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-white p-6 shadow-2xl ring-1 ring-slate-200/60">
        {/* Close button */}
        <button
          onClick={handleDismiss}
          className="absolute right-4 top-4 rounded-full p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
          aria-label={t('ui.notifications.close')}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>

        {/* Icon */}
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-50 text-amber-500">
          <svg className="h-7 w-7" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9" />
            <path d="M13.73 21a2 2 0 0 1-3.46 0" />
          </svg>
        </div>

        {/* Content */}
        <div className="mt-4 text-center">
          <h3 className="text-lg font-bold text-slate-900">{t('ui.notifications.exam_reminder_title', 'Rappel d\'examen')}</h3>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            {t('ui.notifications.exam_date_message', {
              defaultValue: 'Votre examen est prévu le :',
            })}
          </p>
          <div className="mt-3 rounded-2xl bg-amber-50 px-4 py-3">
            <p className="text-base font-bold text-amber-700">{formattedDate}</p>
            {showTime && <p className="text-sm font-semibold text-amber-600">{formattedTime}</p>}
          </div>
          <p className="mt-3 text-sm text-slate-500">
            {t('ui.notifications.exam_prepare', 'Préparez-vous bien et bonne chance !')}
          </p>
        </div>

        {/* Action */}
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
