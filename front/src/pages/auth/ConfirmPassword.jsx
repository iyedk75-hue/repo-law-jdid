import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import GuestLayout from '@/layouts/GuestLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function ConfirmPassword() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [password, setPassword] = useState('');
  const [errors, setErrors] = useState({});
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setProcessing(true);
    setErrors({});
    try {
      await api.post('/confirm-password', { password });
      await api.replayPendingSuperAdminAction();
      const next = searchParams.get('next');
      if (next && next.startsWith('/')) {
        navigate(next, { replace: true });
        return;
      }
      if (user?.role === 'super_admin') {
        navigate('/super-admin/dashboard', { replace: true });
        return;
      }
      if (user?.role === 'admin') {
        navigate('/admin/dashboard', { replace: true });
        return;
      }
      navigate('/dashboard', { replace: true });
    } catch (err) {
      if (err.errors) setErrors(err.errors);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <GuestLayout>
      <div className="mb-4 text-sm text-slate-600">
        {t('ui.auth.confirm_password_text')}
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.password')}</label>
          <input id="password" className="form-input-auth" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required autoFocus autoComplete="current-password" />
          <InputError messages={errors.password} className="mt-2" />
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={processing} className="btn-primary">
            {t('ui.auth.confirm')}
          </button>
        </div>
      </form>
    </GuestLayout>
  );
}
