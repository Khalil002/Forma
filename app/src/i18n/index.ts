/* eslint-disable import/no-named-as-default-member -- i18next is used through its default instance */
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './en';
import es from './es';
import type { Language } from '../domain';

export function initI18n(language: Language) {
  if (i18n.isInitialized) {
    if (i18n.language !== language) i18n.changeLanguage(language);
    return i18n;
  }
  i18n.use(initReactI18next).init({
    resources: { en: { translation: en }, es: { translation: es } },
    lng: language,
    fallbackLng: 'en',
    interpolation: { escapeValue: false },
    returnNull: false,
  });
  return i18n;
}

export function setLanguage(language: Language) {
  i18n.changeLanguage(language);
}

export default i18n;
