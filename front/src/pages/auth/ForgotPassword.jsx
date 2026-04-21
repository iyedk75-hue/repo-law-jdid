import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import GuestLayout from '@/layouts/GuestLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';

export default function ForgotPassword() {
  const { t } = useTranslation();
  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    try {
      const data = await api.post('/forgot-password', { email });
      setStatus(data.status || t('ui.auth.reset_link_sent'));
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <GuestLayout>
      <div className="mb-4 text-sm text-slate-600">
        {t('ui.auth.forgot_password_text')}
      </div>

      {status && <div className="mb-4 text-sm font-medium text-emerald-600">{status}</div>}

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.email')}</label>
          <input id="email" className="form-input-auth" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoFocus />
          <InputError messages={errors.email} className="mt-2" />
        </div>

        <div className="flex items-center justify-end">
          <button type="submit" disabled={processing} className="btn-primary">
            {t('ui.auth.send_reset_link')}
          </button>
        </div>
      </form>
    </GuestLayout>
  );
}
