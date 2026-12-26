import React from 'react';
import PageHeader from './common/PageHeader';
import LanguageSwitcher from './LanguageSwitcher';
import { useTranslation } from '../i18n';
import { DELETION_REQUEST_EMAIL, terms } from '../i18n/legal';

const TermsOfService: React.FC = () => {
  const { language } = useTranslation();
  const { title, sections } = terms[language];

  return (
    <div className="min-h-screen">
      <PageHeader>
        <LanguageSwitcher />
      </PageHeader>

      <main className="wide py-16">
        <div className="max-w-narrow">
          <h1 className="text-display mb-8">{title}</h1>

          <div className="space-y-8 text-ink-muted">
            {sections.map((section, index) => (
              <section key={section.heading}>
                <h2 className="text-h2 mb-4 text-ink">{section.heading}</h2>
                <p className="text-body max-w-prose">{section.body}</p>
                {index === sections.length - 1 && DELETION_REQUEST_EMAIL && (
                  <p className="text-body mt-4">
                    <a href={`mailto:${DELETION_REQUEST_EMAIL}`} className="text-ink underline transition hover:text-ink-muted">
                      {DELETION_REQUEST_EMAIL}
                    </a>
                  </p>
                )}
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
};

export default TermsOfService;
