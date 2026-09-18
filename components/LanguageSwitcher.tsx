import React from 'react';
import { useTranslation } from '../i18n';

const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage } = useTranslation();

  return (
    <div className="flex items-center bg-raised rounded-control text-small">
      <button
        onClick={() => setLanguage('en-US')}
        className={`px-4 py-2 rounded-control transition ${language === 'en-US' ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'
          }`}
      >
        EN
      </button>
      <div className="w-px h-4 bg-hairline"></div>
      <button
        onClick={() => setLanguage('pt-PT')}
        className={`px-4 py-2 rounded-control transition ${language === 'pt-PT' ? 'text-ink font-semibold' : 'text-ink-muted hover:text-ink'
          }`}
      >
        PT
      </button>
    </div>
  );
};

export default LanguageSwitcher;
