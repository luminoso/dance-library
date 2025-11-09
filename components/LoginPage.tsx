import React from 'react';
import GoogleIcon from './icons/GoogleIcon';
import FacebookIcon from './icons/FacebookIcon';
import TwitterIcon from './icons/TwitterIcon';
import OutlookIcon from './icons/OutlookIcon';
import { useTranslation } from '../i18n';
import { useAppContext } from '../context/AppContext';

const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { login } = useAppContext();

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 p-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-slate-800 rounded-2xl shadow-2xl">
        <div>
          <h1 className="text-center text-4xl font-extrabold text-white tracking-tight">
            {t('app.title')}
          </h1>
          <h2 className="mt-2 text-center text-lg text-indigo-400">
            {t('login.title')}
          </h2>
        </div>
        
        <div className="space-y-4">
          <p className="text-center text-slate-400">{t('login.instructions')}</p>
          <SocialButton provider="Google" icon={<GoogleIcon />} onClick={() => login('google')} />
          <SocialButton provider="Facebook" icon={<FacebookIcon />} onClick={() => login('facebook')} />
          <SocialButton provider="Twitter (X)" icon={<TwitterIcon />} onClick={() => login('twitter')} />
          <SocialButton provider="Outlook" icon={<OutlookIcon />} onClick={() => login('outlook')} />
        </div>
      </div>
    </div>
  );
};

const SocialButton: React.FC<{ provider: string; icon: React.ReactNode; onClick: () => void }> = ({ provider, icon, onClick }) => {
  const { t } = useTranslation();
  return (
    <button
      onClick={onClick}
      className="w-full flex items-center justify-center gap-3 py-3 px-4 bg-slate-700 hover:bg-slate-600 rounded-lg transition-colors text-slate-200 font-medium"
    >
      {icon}
      {t('login.signInWith', { provider })}
    </button>
  );
};


export default LoginPage;
