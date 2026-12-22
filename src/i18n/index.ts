// Hermes lacks Intl.PluralRules on some Android builds; i18next needs it for plural keys.
import 'intl-pluralrules';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { getLocales } from 'expo-localization';
import type { Language } from '@/stores/settingsStore';
import ar from './ar';
import en from './en';
import ur from './ur';

declare module 'i18next' {
  interface CustomTypeOptions {
    defaultNS: 'translation';
    resources: { translation: typeof en };
  }
}

export const LANGUAGES: { id: Language; label: string; native: string }[] = [
  { id: 'en', label: 'English', native: 'English' },
  { id: 'ar', label: 'Arabic', native: 'العربية' },
  { id: 'ur', label: 'Urdu', native: 'اردو' },
];

export function deviceLanguage(): Language {
  try {
    const code = getLocales()[0]?.languageCode ?? 'en';
    return code === 'ar' ? 'ar' : code === 'ur' ? 'ur' : 'en';
  } catch {
    return 'en';
  }
}

if (!i18n.isInitialized) {
  void i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, ar: { translation: ar }, ur: { translation: ur } },
    lng: 'en',
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
    react: { useSuspense: false },
  });
}

export function setLanguage(lang: Language) {
  if (i18n.language !== lang) void i18n.changeLanguage(lang);
}

export function useT() {
  const { t, i18n: inst } = useTranslation();
  return { t, lang: (inst.language as Language) ?? 'en' };
}

/** Intl locale used for date/time formatting per UI language. */
export function intlLocale(lang: Language) {
  return lang === 'ar' ? 'ar-u-ca-gregory-nu-arab' : lang === 'ur' ? 'ur-PK-u-ca-gregory' : 'en-US';
}

export default i18n;
