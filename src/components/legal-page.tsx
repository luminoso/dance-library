import { appConfig } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import type { Language } from "@/lib/language";
import type { LegalText } from "@/lib/legal";
import { useTitle } from "@/lib/page";
import { LanguageSwitcher } from "./language-switcher";
import { PageShell } from "./page-shell";

/** The last section of each text says whom to write to, so the address follows it. */
export function LegalPage({ text }: { text: Record<Language, LegalText> }) {
  const { language } = useI18n();
  const { title, sections } = text[language];
  useTitle(title);
  return (
    <PageShell actions={<LanguageSwitcher />}>
      <article className="wide pt-16">
        <div className="max-w-narrow">
          <h1 className="mb-8 text-display">{title}</h1>
          <div className="space-y-8">
            {sections.map(({ heading, body }) => (
              <section key={heading}>
                <h2 className="mb-4 text-h2">{heading}</h2>
                <p className="max-w-prose text-body text-ink-muted">{body}</p>
              </section>
            ))}
          </div>
          {appConfig.contactEmail && (
            <a
              href={`mailto:${appConfig.contactEmail}`}
              className="mt-4 inline-block text-body text-ink underline underline-offset-4 transition hover:text-ink-muted"
            >
              {appConfig.contactEmail}
            </a>
          )}
        </div>
      </article>
    </PageShell>
  );
}
