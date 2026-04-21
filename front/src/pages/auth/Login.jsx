import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/contexts/AuthContext';
import GuestLayout from '@/layouts/GuestLayout';
import InputError from '@/components/ui/InputError';
import api from '@/lib/api';

export default function Login({ isAdminLogin = false, isSuperAdminLogin = false }) {
  const { t } = useTranslation();
  const { login, logout, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({ email: '', password: '', remember: false });
  const [errors, setErrors] = useState({});
  const [status, setStatus] = useState('');
  const [processing, setProcessing] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setStatus('');

    if (!form.remember) {
      setErrors({ remember: [t('ui.auth.remember_required')] });
      return;
    }

    setProcessing(true);
    try {
      if (isAuthenticated) await logout();
      const endpoint = isSuperAdminLogin ? '/super-admin/login' : isAdminLogin ? '/admin/login' : '/login';
      const data = await api.post(endpoint, form);
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      login(data.user);
      const destination = data?.user?.role === 'super_admin'
        ? '/super-admin/dashboard'
        : data?.user?.role === 'admin'
          ? '/admin/dashboard'
          : '/dashboard';
      navigate(destination, { replace: true });
    } catch (err) {
      const translated = {};
      if (err.errors) {
        Object.entries(err.errors).forEach(([key, msgs]) => {
          translated[key] = msgs.map(m => t(`ui.auth.errors.${m}`, m));
        });
        setErrors(translated);
      }
      if (err.message) {
        const translatedMsg = t(`ui.auth.errors.${err.message}`, err.message);
        setStatus(translatedMsg);
      }
    } finally {
      setProcessing(false);
    }
  };

  // Super admin login has its own standalone layout
  if (isSuperAdminLogin) {
    return (
      <GuestLayout isAdminLogin={true}>
        <div className="space-y-8">
          <div className="space-y-4">
            {status && <p className="text-sm text-emerald-600">{status}</p>}
            <div className="space-y-3">
              <span className="inline-flex rounded-full border border-violet-200 bg-violet-50 px-4 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-violet-600">
                {t('ui.auth.super_admin_badge')}
              </span>
              <div>
                <h2 className="text-3xl font-extrabold tracking-tight text-slate-950">
                  {t('ui.auth.super_admin_heading')}
                </h2>
                <p className="mt-2 text-sm leading-6 text-slate-500">
                  {t('ui.auth.super_admin_intro')}
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.email')}</label>
              <input id="email" className="form-input-auth" type="text" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoFocus autoComplete="username" />
              <InputError messages={errors.email} className="mt-2" />
            </div>
            <div>
              <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.password')}</label>
              <input id="password" className="form-input-auth" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="current-password" />
              <InputError messages={errors.password} className="mt-2" />
            </div>
            <label htmlFor="remember_me" className="inline-flex items-center gap-3 text-sm text-slate-600">
              <input id="remember_me" type="checkbox" className="rounded border-slate-300 text-violet-600 shadow-sm focus:ring-violet-500" checked={form.remember} onChange={(e) => setForm({ ...form, remember: e.target.checked })} />
              <span>{t('ui.auth.remember_me')}</span>
            </label>
            <div className="flex justify-end">
              <button type="submit" disabled={processing} className="btn-admin-entry">
                {t('ui.auth.enter_dashboard')}
              </button>
            </div>
          </form>
        </div>
      </GuestLayout>
    );
  }

  return (
    <GuestLayout isAdminLogin={isAdminLogin}>
      <div className="space-y-8">
        <div className="space-y-4">
          {status && <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">{status}</div>}

          {/* Tab switcher */}
          <div className="flex items-center justify-between rounded-full bg-slate-100 p-1 text-sm font-semibold">
            <Link to="/login" className={`${!isAdminLogin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'} rounded-full px-4 py-2`}>
              {t('ui.auth.candidate_tab')}
            </Link>
            <Link to="/admin/login" className={`${isAdminLogin ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500'} rounded-full px-4 py-2`}>
              {t('ui.auth.admin_tab')}
            </Link>
          </div>

          <div className="space-y-3">
            <span className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-4 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-slate-500">
              {isAdminLogin ? t('ui.auth.admin_badge') : t('ui.auth.candidate_badge')}
            </span>
            <div>
              <h2 className="text-3xl font-extrabold tracking-tight text-slate-950">
                {isAdminLogin ? t('ui.auth.admin_heading') : t('ui.auth.candidate_heading')}
              </h2>
              <p className="mt-2 text-sm leading-6 text-slate-500">
                {isAdminLogin ? t('ui.auth.admin_intro') : t('ui.auth.candidate_intro')}
              </p>
            </div>

            {!isAdminLogin && (
              <div className="rounded-3xl border border-amber-200 bg-amber-50/80 p-4 text-sm leading-6 text-amber-900">
                <p className="font-semibold">{t('ui.auth.first_login_title')}</p>
                <p className="mt-1">{t('ui.auth.candidate_first_login_hint')}</p>
              </div>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.phone_number')}</label>
            <input id="email" className="form-input-auth" type="text" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required autoFocus autoComplete="username" />
            <InputError messages={errors.email} className="mt-2" />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-sm font-semibold text-slate-700">{t('ui.auth.password')}</label>
            <input id="password" className="form-input-auth" type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required autoComplete="current-password" />
            <InputError messages={errors.password} className="mt-2" />
          </div>

          <label htmlFor="remember_me" className="inline-flex items-center gap-3 text-sm text-slate-600">
            <input id="remember_me" type="checkbox" className="rounded border-slate-300 text-sky-600 shadow-sm focus:ring-sky-500" checked={form.remember} onChange={(e) => { setForm({ ...form, remember: e.target.checked }); if (e.target.checked) setErrors((prev) => { const nextErrors = { ...prev }; delete nextErrors.remember; return nextErrors; }); }} />
            <span>{t('ui.auth.remember_me')}</span>
          </label>
          <InputError messages={errors.remember} className="mt-1" />

          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <a href="https://wa.me/21699000000" target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-green-600 hover:text-green-700">
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
              {t('ui.auth.whatsapp_contact')}
            </a>
            <button type="submit" disabled={processing} className={isAdminLogin ? 'btn-admin-entry' : 'btn-primary'}>
              {isAdminLogin ? t('ui.auth.enter_dashboard') : t('ui.auth.sign_in')}
            </button>
          </div>
        </form>

        <Link to="/" className="inline-flex items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 px-5 py-3 text-sm font-semibold text-slate-600 transition hover:bg-slate-100">
          <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5 3 12m0 0 7.5-7.5M3 12h18" /></svg>
          {t('ui.guest.back_home', 'Retour à l\'accueil')}
        </Link>
      </div>
    </GuestLayout>
  );
}
