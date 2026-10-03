import React, { useEffect, useRef, useState } from 'react';
import GoogleIcon from './icons/GoogleIcon';
import FacebookIcon from './icons/FacebookIcon';

import OutlookIcon from './icons/OutlookIcon';
import { useTranslation } from '../i18n';
import { useAppContext } from '../context/AppContext';
import Button from './common/Button';

const LoginPage: React.FC = () => {
  const { t } = useTranslation();
  const { login, logout, checkAgain, signInOutcome } = useAppContext();
  const [isChecking, setIsChecking] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const shownOutcome = useRef(signInOutcome);

  // Moving focus to the heading announces the new outcome and keeps keyboard focus on the page
  // when the button that changed it is gone.
  useEffect(() => {
    if (shownOutcome.current === signInOutcome) return;
    shownOutcome.current = signInOutcome;
    headingRef.current?.focus();
  }, [signInOutcome]);

  const handleCheckAgain = async () => {
    setIsChecking(true);
    await checkAgain();
    setIsChecking(false);
  };

  return (
    <div className="flex items-center justify-center p-4">
      <div className="w-full max-w-dialog p-8 space-y-6 bg-surface border border-hairline rounded-control">
        <div>
          <h1 className="text-display">
            {t('app.title')}
          </h1>
          <h2 ref={headingRef} tabIndex={-1} className={`mt-2 text-h2 ${signInOutcome ? 'text-ink' : 'text-ink-muted'}`}>
            {t(signInOutcome ? `login.${signInOutcome}.title` : 'login.title')}
          </h2>
          {signInOutcome && <p className="mt-4 text-body text-ink-muted">{t(`login.${signInOutcome}.body`)}</p>}
        </div>

        {signInOutcome ? (
          <div className="flex flex-wrap gap-4">
            {signInOutcome === 'pending' && (
              <Button variant="secondary" className="min-h-11 md:min-h-0" pending={isChecking} onClick={handleCheckAgain}>{t('login.pending.checkAgain')}</Button>
            )}
            <Button variant="secondary" className="min-h-11 md:min-h-0" onClick={logout}>{t('login.useAnotherAccount')}</Button>
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-ink-muted">{t('login.instructions')}</p>
            <SocialButton provider="Google" icon={<GoogleIcon />} onClick={() => login('google')} />
            <SocialButton provider="Facebook" icon={<FacebookIcon />} onClick={() => login('facebook')} />
            <SocialButton provider="Microsoft" icon={<OutlookIcon />} onClick={() => login('outlook')} />
          </div>
        )}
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
