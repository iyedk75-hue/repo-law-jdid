import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import GuestLayout from '@/layouts/GuestLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';

export default function ResetPassword() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [form, setForm] = useState({
    token: searchParams.get('token') || '',
    email: searchParams.get('email') || '',
    password: '',
    password_confirmation: '',
  });
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    try {
      await api.post('/reset-password', form);
      navigate('/login');
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <GuestLayout>
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.email')}</label>
          <input id="email" className="form-input-auth" type="email" value={form.email} onChange={set('email')} required autoFocus autoComplete="username" />
          <InputError messages={errors.email} className="mt-2" />
        </div>

        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.password')}</label>
          <input id="password" className="form-input-auth" type="password" value={form.password} onChange={set('password')} required autoComplete="new-password" />
          <InputError messages={errors.password} className="mt-2" />
        </div>

        <div>
          <label htmlFor="password_confirmation" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.confirm_password')}</label>
          <input id="password_confirmation" className="form-input-auth" type="password" value={form.password_confirmation} onChange={set('password_confirmation')} required autoComplete="new-password" />
          <InputError messages={errors.password_confirmation} className="mt-2" />
        </div>

        <div className="flex items-center justify-end">
          <button type="submit" disabled={processing} className="btn-primary">
            {t('ui.auth.reset_password')}
          </button>
        </div>
      </form>
    </GuestLayout>
  );
}
