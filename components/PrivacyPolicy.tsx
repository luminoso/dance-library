import React from 'react';
import PageHeader from './common/PageHeader';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from '../i18n';
import { privacy } from '../i18n/legal';

const PrivacyPolicy: React.FC = () => {
  const { language } = useTranslation();
  const { title, sections } = privacy[language];

  return (
    <div className="min-h-screen">
      <PageHeader>
        <LanguageSwitcher />
      </PageHeader>

      <main className="wide py-16">
        <div className="max-w-narrow">
          <h1 className="text-display mb-8">{title}</h1>

          <div className="space-y-8 text-ink-muted">
            {sections.map(section => (
              <section key={section.heading}>
                <h2 className="text-h2 mb-4 text-ink">{section.heading}</h2>
                <p className="text-body max-w-prose">{section.body}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default PrivacyPolicy;
