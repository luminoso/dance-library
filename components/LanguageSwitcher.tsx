import React from 'react';
import { useTranslation } from '../i18n';

const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage } = useTranslation();

  return (
    <div className="flex items-center bg-raised rounded-control text-small font-semibold">
      <button
        onClick={() => setLanguage('en-US')}
        className={`px-4 py-2 rounded-control transition ${language === 'en-US' ? 'bg-signal text-base' : 'text-ink-muted hover:text-ink'
          }`}
      >
        EN
      </button>
      <div className="w-px h-4 bg-hairline"></div>
      <button
        onClick={() => setLanguage('pt-PT')}
        className={`px-4 py-2 rounded-control transition ${language === 'pt-PT' ? 'bg-signal text-base' : 'text-ink-muted hover:text-ink'
          }`}
      >
        PT
      </button>
    </div>
  );
};

export default LanguageSwitcher;
