import { useLocale } from '@/contexts/LocaleContext';
import { useTranslation } from 'react-i18next';

export default function LocaleSwitcher({ compact = false }) {
  const { locale, switchLocale } = useLocale();
  const { t } = useTranslation();

  const languages = {
    ar: compact ? t('ui.locale.ar_short') : t('ui.locale.arabic'),
    fr: compact ? t('ui.locale.fr_short') : t('ui.locale.french'),
  };

  return (
    <div className={`locale-switcher${compact ? ' locale-switcher-compact' : ''}`} role="group" aria-label={t('ui.locale.switcher_label')}>
      {Object.entries(languages).map(([loc, label]) => (
        <button
          key={loc}
          onClick={() => switchLocale(loc)}
          className={`locale-switcher-link${locale === loc ? ' locale-switcher-link-active' : ''}`}
          aria-current={locale === loc ? 'true' : 'false'}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
