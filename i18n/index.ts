import React, { createContext, useContext, useState, useMemo, useEffect } from 'react';
import { DEFAULT_LANGUAGE } from '../services/constants';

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

export const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguage] = useState<SupportedLanguage>(getInitialLanguage());
  const [translations, setTranslations] = useState<Record<SupportedLanguage, any> | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchTranslations = async () => {
        try {
            const [enUS, ptPT] = await Promise.all([
                fetch('./i18n/locales/en-US.json').then(res => res.json()),
                fetch('./i18n/locales/pt-PT.json').then(res => res.json())
            ]);
            setTranslations({ 'en-US': enUS, 'pt-PT': ptPT });
        } catch (error) {
            console.error("Failed to load translation files:", error);
        } finally {
            setIsLoading(false);
        }
    };
    fetchTranslations();
  }, []);

  const t = useMemo(() => (key: string, options?: Record<string, string | number>): string => {
    if (!translations) {
        return key; // Return key during load
    }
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
  }, [language, translations]);

  if (isLoading) {
    // Render nothing while translations are loading to prevent flicker
    return null;
  }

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