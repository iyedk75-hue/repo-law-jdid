import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export default function ConfirmPopup({ show, title, message, onConfirm, onCancel }) {
  const { t } = useTranslation();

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="w-[22rem] rounded-lg border border-gray-200 bg-white p-6 shadow-2xl">
        <h3 className="text-lg font-medium text-gray-900">{title}</h3>
        <p className="mt-2 text-sm text-gray-600">{message}</p>
        <div className="mt-5 flex justify-end gap-3">
          <button type="button" onClick={onCancel} className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50">{t('ui.common.cancel')}</button>
          <button type="button" onClick={onConfirm} className="btn-primary">{t('ui.common.confirm')}</button>
        </div>
      </div>
    </div>
  );
}
