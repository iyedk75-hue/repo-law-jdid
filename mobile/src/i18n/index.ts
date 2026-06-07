import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import { I18nManager } from "react-native";
import * as Localization from "expo-localization";
import AsyncStorage from "@react-native-async-storage/async-storage";

import ar from "./locales/ar.json";
import fr from "./locales/fr.json";

export const SUPPORTED = ["ar", "fr"] as const;
export type Locale = (typeof SUPPORTED)[number];
const LOCALE_KEY = "massar_locale";

export const isRtlLocale = (l: string) => l === "ar";

function deviceDefault(): Locale {
  const tag = Localization.getLocales()[0]?.languageCode ?? "ar";
  return tag === "fr" ? "fr" : "ar";
}

export async function initI18n(): Promise<Locale> {
  const stored = (await AsyncStorage.getItem(LOCALE_KEY)) as Locale | null;
  const locale: Locale = stored && SUPPORTED.includes(stored) ? stored : deviceDefault();

  await i18n.use(initReactI18next).init({
    resources: { ar: { translation: ar }, fr: { translation: fr } },
    lng: locale,
    fallbackLng: "fr",
    interpolation: { escapeValue: false },
    returnNull: false,
    // Hermes lacks full Intl.PluralRules — use the v3 plural format to avoid the
    // startup warning (we only use {{count}} interpolation, not plural keys).
    compatibilityJSON: "v3",
    // React Native doesn't use Suspense for i18n; disabling it prevents the
    // "change in order of Hooks" / "Expected static flag" errors.
    react: { useSuspense: false },
  });

  applyDirection(locale);
  return locale;
}

/** Persist + apply a locale. Returns true if an RTL flip requires an app reload. */
export async function setLocale(locale: Locale): Promise<boolean> {
  await AsyncStorage.setItem(LOCALE_KEY, locale);
  await i18n.changeLanguage(locale);
  return applyDirection(locale);
}

function applyDirection(locale: Locale): boolean {
  const shouldRtl = isRtlLocale(locale);
  if (I18nManager.isRTL !== shouldRtl) {
    I18nManager.allowRTL(shouldRtl);
    I18nManager.forceRTL(shouldRtl);
    return true; // caller should reload the app for the change to fully apply
  }
  return false;
}

export default i18n;
