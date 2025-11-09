import React from 'react';
import { useTranslation } from '../i18n';

const LanguageSwitcher: React.FC = () => {
  const { language, setLanguage } = useTranslation();

  return (
    <div className="flex items-center bg-slate-700 rounded-full text-sm font-semibold">
      <button
        onClick={() => setLanguage('en-US')}
        className={`px-3 py-1 rounded-full transition-colors ${
          language === 'en-US' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
        }`}
      >
        EN
      </button>
      <div className="w-px h-4 bg-slate-600"></div>
      <button
        onClick={() => setLanguage('pt-PT')}
        className={`px-3 py-1 rounded-full transition-colors ${
          language === 'pt-PT' ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
        }`}
      >
        PT
      </button>
    </div>
  );
};

export default LanguageSwitcher;
