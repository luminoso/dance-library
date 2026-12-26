import React from 'react';
import { useTranslation, type SupportedLanguage } from '../i18n';

const LANGUAGES: { code: SupportedLanguage; label: string }[] = [
  { code: 'pt-PT', label: 'PT' },
  { code: 'en-US', label: 'EN' },
];

const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage } = useTranslation();

  return (
    <div className="flex items-center bg-raised rounded-control text-small">
      {LANGUAGES.map(({ code, label }, index) => (
        <React.Fragment key={code}>
          {index > 0 && <div className="w-px h-4 bg-hairline"></div>}
          <button
            onClick={() => setLanguage(code)}
            aria-pressed={language === code}
            lang={code}
            className={`min-h-11 md:min-h-0 px-4 py-2 rounded-control transition ${language === code ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'}`}
          >
            {label}
          </button>
        </React.Fragment>
      ))}
    </div>
  );
};

export default LanguageSwitcher;
