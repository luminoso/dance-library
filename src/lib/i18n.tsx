import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import enGB from "@/locales/en-GB.json";
import ptPT from "@/locales/pt-PT.json";
import { pickLanguage, translate, type Language, type Translate } from "./language";

const TEXTS = { "en-GB": enGB, "pt-PT": ptPT };
const STORAGE_KEY = "language";

type I18n = { language: Language; setLanguage: (language: Language) => void; t: Translate };
const I18nContext = createContext<I18n | null>(null);

// A browser that blocks storage still gets the language, just not remembered.
function savedLanguage(): string | null {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveLanguage(language: Language) {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Nothing to do: see savedLanguage.
  }
}

export function I18nProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(() =>
    pickLanguage(savedLanguage(), navigator.languages),
  );

  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);

  const value = useMemo<I18n>(
    () => ({
      language,
      setLanguage: (next) => {
        saveLanguage(next);
        setLanguage(next);
      },
      t: (key, values) => {
        const text = translate(TEXTS[language], key, values);
        if (text === key) console.warn(`No text for ${key} in ${language}`);
        return text;
      },
    }),
    [language],
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}

export function useI18n(): I18n {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n needs an I18nProvider above it");
  return value;
}
