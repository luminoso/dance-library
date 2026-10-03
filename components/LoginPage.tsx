import React from 'react';
import GoogleIcon from './icons/GoogleIcon';
import FacebookIcon from './icons/FacebookIcon';

import OutlookIcon from './icons/OutlookIcon';
import { useTranslation } from '../i18n';
import { useAppContext } from '../context/AppContext';

const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { login } = useAppContext();

  return (
    <div className="flex items-center justify-center p-4">
      <div className="w-full max-w-md p-8 space-y-6 bg-surface border border-hairline rounded-control">
        <div>
          <h1 className="text-display">
            {t('app.title')}
          </h1>
          <h2 className="mt-2 text-h2 text-ink-muted">
            {t('login.title')}
          </h2>
        </div>

        <div className="space-y-4">
          <p className="text-ink-muted">{t('login.instructions')}</p>
          <SocialButton provider="Google" icon={<GoogleIcon />} onClick={() => login('google')} />
          <SocialButton provider="Facebook" icon={<FacebookIcon />} onClick={() => login('facebook')} />
          <SocialButton provider="Microsoft" icon={<OutlookIcon />} onClick={() => login('outlook')} />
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
      className="w-full flex items-center gap-4 py-4 px-4 bg-raised border border-hairline rounded-control transition hover:border-ink-muted text-ink font-medium"
    >
      {icon}
      {t('login.signInWith', { provider })}
    </button>
  );
};


export default LoginPage;
