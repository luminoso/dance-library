import React from 'react';
import { useTranslation } from '../../i18n';
import Link from '../routing/Link';

const PageHeader: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();

  return (
    <header className="bg-surface border-b border-hairline">
      <div className="wide flex items-center justify-between gap-4 py-4">
        <p className="text-h2 md:text-h1 min-w-0 truncate">
          <Link to="/" className="transition hover:text-ink-muted">{t('app.title')}</Link>
        </p>
        {children}
      </div>
    </header>
  );
};

export default PageHeader;
