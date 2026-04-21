import { createContext, useContext, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

const LocaleContext = createContext(null);

export function LocaleProvider({ children }) {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const isRtl = locale === 'ar';

  const switchLocale = (newLocale) => {
    i18n.changeLanguage(newLocale);
    localStorage.setItem('locale', newLocale);
  };

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = 'ltr';
    document.body.classList.toggle('locale-rtl', isRtl);
    document.body.classList.toggle('locale-ltr', !isRtl);
  }, [locale, isRtl]);

  return (
    <LocaleContext.Provider value={{ locale, isRtl, switchLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useLocale() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error('useLocale must be inside LocaleProvider');
  return ctx;
}
