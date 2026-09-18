import React, { createContext, useContext, useEffect, useState, useMemo } from 'react';
import { DEFAULT_LANGUAGE } from '../services/constants';
import enUS from './locales/en-US.json';
import ptPT from './locales/pt-PT.json';

export type SupportedLanguage = 'en-US' | 'pt-PT';

interface LanguageContextType {
  language: SupportedLanguage;
  setLanguage: (language: SupportedLanguage) => void;
  t: (key: string, options?: Record<string, string | number>) => string;
}

const getInitialLanguage = (): SupportedLanguage => {
  const browserLang = navigator.language;
  if (browserLang.startsWith('pt')) {
    return 'pt-PT';
  }
  return DEFAULT_LANGUAGE as SupportedLanguage;
}

const getNestedTranslation = (obj: any, key: string): string | undefined => {
  return key.split('.').reduce((o, i) => (o ? o[i] : undefined), obj);
}

// Translations are now loaded directly at import time
const translations: Record<SupportedLanguage, any> = {
  'en-US': enUS,
  'pt-PT': ptPT
};

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<SupportedLanguage>(getInitialLanguage());

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const t = useMemo(() => (key: string, options?: Record<string, string | number>): string => {
    let translation = getNestedTranslation(translations[language], key);

    if (!translation) {
      // Fallback to English if translation is missing
      translation = getNestedTranslation(translations['en-US'], key);
      if (!translation) {
        console.warn(`Translation not found for key: ${key}`);
        return key; // Return the key itself as a last resort
      }
    }

    if (options) {
      Object.keys(options).forEach(optionKey => {
        const regex = new RegExp(`{{${optionKey}}}`, 'g');
        translation = (translation as string).replace(regex, String(options[optionKey]));
      });
    }

    return translation;
  }, [language]);

  return React.createElement(
    LanguageContext.Provider,
    { value: { language, setLanguage, t } },
    children
  );
};

export const useTranslation = (): LanguageContextType => {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useTranslation must be used within a LanguageProvider');
  }
  return context;
};
