import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import ar from './locales/ar.json';
import fr from './locales/fr.json';

const savedLocale = localStorage.getItem('locale') || 'ar';

i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, fr: { translation: fr } },
  lng: savedLocale,
  fallbackLng: 'ar',
  interpolation: { escapeValue: false },
});

export default i18n;
