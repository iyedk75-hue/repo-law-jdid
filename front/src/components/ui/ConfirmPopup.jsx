import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export default function ConfirmPopup({ show, title, message, onConfirm, onCancel, confirmLabel, cancelLabel }) {
  const { t } = useTranslation();
  const confirmButtonClass = 'inline-flex items-center justify-center rounded-full border border-transparent bg-gradient-to-r from-[#d97706] via-[#ea580c] to-[#f97316] px-4 py-2.5 text-sm font-semibold text-white shadow-[0_16px_34px_rgba(217,119,6,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_38px_rgba(234,88,12,0.34)] focus:outline-none focus:ring-4 focus:ring-[#f59e0b]/20';
  const cancelButtonClass = 'inline-flex items-center justify-center rounded-2xl border border-[rgba(251,146,60,0.22)] bg-white px-4 py-2.5 text-sm font-semibold text-[#7c2d12] transition hover:bg-[#fff7ed] focus:outline-none focus:ring-4 focus:ring-[#fdba74]/15';

  useEffect(() => {
    if (show) {
      document.body.classList.add('overflow-hidden');
      document.documentElement.classList.add('overflow-hidden');
      return () => {
        document.body.classList.remove('overflow-hidden');
        document.documentElement.classList.remove('overflow-hidden');
      };
    }
  }, [show]);

  if (!show) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center px-4 pt-20">
      <div className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={onCancel} />
      <div className="relative w-full max-w-md animate-[slideUp_0.3s_ease-out] rounded-3xl bg-[linear-gradient(180deg,rgba(255,255,255,0.99),rgba(255,247,237,0.95))] p-6 shadow-2xl ring-1 ring-[rgba(251,146,60,0.18)]">
        <button
          type="button"
          onClick={onCancel}
          className="absolute right-4 top-4 rounded-full p-1.5 text-[#c2410c] transition hover:bg-[#fff0e2] hover:text-[#9a3412]"
          aria-label={t('ui.common.cancel')}
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
        <div className="mt-4 text-center">
          <h3 className="text-lg font-bold text-[#431407]">{title}</h3>
          <p className="mt-2 text-sm leading-7 text-[#7c2d12]">{message}</p>
        </div>
        <div className="mt-6 flex items-center justify-end gap-3">
          <button type="button" onClick={onCancel} className={cancelButtonClass}>{cancelLabel || t('ui.common.cancel')}</button>
          <button type="button" onClick={onConfirm} className={confirmButtonClass}>{confirmLabel || t('ui.common.confirm')}</button>
        </div>
      </div>
    </div>
  );
}
