import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import GuestLayout from '@/layouts/GuestLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';

export default function Register() {
  const { t } = useTranslation();
  const { login } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ name: '', email: '', password: '', password_confirmation: '' });
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    try {
      const data = await api.post('/register', form);
      login(data.user);
      navigate('/dashboard');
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
          <label htmlFor="name" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.name')}</label>
          <input id="name" className="form-input-auth" type="text" value={form.name} onChange={set('name')} required autoFocus autoComplete="name" />
          <InputError messages={errors.name} className="mt-2" />
        </div>

        <div>
          <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.email')}</label>
          <input id="email" className="form-input-auth" type="email" value={form.email} onChange={set('email')} required autoComplete="username" />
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

        <div className="flex items-center justify-end gap-4">
          <Link className="text-sm font-semibold text-slate-500 hover:text-slate-900" to="/login">
            {t('ui.auth.already_registered')}
          </Link>
          <button type="submit" disabled={processing} className="btn-primary">
            {t('ui.auth.register')}
          </button>
        </div>
      </form>
    </GuestLayout>
  );
}
