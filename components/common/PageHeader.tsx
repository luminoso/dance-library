import React from 'react';
import { useTranslation } from '../../i18n';
import Link from '../routing/Link';

const PageHeader: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { t } = useTranslation();

  return (
    <header className="bg-surface border-b border-hairline">
      <div className="wide flex items-center justify-between gap-4 py-4">
        <h1 className="text-h1 whitespace-nowrap">
          <Link to="/" className="transition hover:text-signal">{t('app.title')}</Link>
        </h1>
        {children}
      </div>
    </header>
  );
};

export default PageHeader;
