import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '@/contexts/LocaleContext';
import MassarLogo from '@/components/ui/MassarLogo';
import LocaleSwitcher from '@/components/ui/LocaleSwitcher';

export default function GuestLayout({ children, isAdminLogin = false }) {
  const { t } = useTranslation();
  useLocale(); // ensure locale context is active

  useEffect(() => {
    // Auth pages have their own dedicated theme (theme-*-auth); the in-app
    // dark-mode toggle must not bleed onto them. Suspend it here and restore
    // the user's preference when leaving the guest area.
    document.body.classList.remove('dark-mode');
    document.body.classList.add('theme-guest');
    document.body.classList.toggle('theme-admin-auth', isAdminLogin);
    document.body.classList.toggle('theme-candidate-auth', !isAdminLogin);
    return () => {
      document.body.classList.remove('theme-guest', 'theme-admin-auth', 'theme-candidate-auth');
      if (localStorage.getItem('massar-dark') === '1') {
        document.body.classList.add('dark-mode');
      }
    };
  }, [isAdminLogin]);

  return (
    <div className="guest-shell">
      {/* Brand panel */}
      <div className="guest-brand-panel">
        <div className="flex items-start justify-between gap-4">
          <Link to="/" className="inline-flex">
            <MassarLogo variant="white" />
          </Link>
          <LocaleSwitcher />
        </div>

        <div className="space-y-5">
          <span className="inline-flex rounded-full border border-white/40 bg-white/20 px-4 py-1 text-xs font-semibold uppercase tracking-[0.28em] text-white">
            {isAdminLogin ? t('ui.guest.admin_badge') : t('ui.guest.candidate_badge')}
          </span>
          <div className="space-y-3">
            <h1 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl" style={{ whiteSpace: 'pre-line' }}>
              {isAdminLogin ? t('ui.guest.admin_heading') : t('ui.guest.candidate_heading')}
            </h1>
            <p className="max-w-xl text-base leading-7 text-white/78">
              {isAdminLogin ? t('ui.guest.admin_body') : t('ui.guest.candidate_body')}
            </p>
          </div>
        </div>
      </div>

      {/* Form panel */}
      <div className="guest-form-panel">
        {children}
      </div>
    </div>
  );
}
