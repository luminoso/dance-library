import { appConfig } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import type { Language } from "@/lib/language";
import { useTitle, type PageText } from "@/lib/page";
import { LanguageSwitcher } from "./language-switcher";
import { PageShell } from "./page-shell";

const LINK_CLASS =
  "inline-block text-body text-ink underline underline-offset-4 transition hover:text-ink-muted";

/** The last section of each text says whom to write to, so the address follows it. */
export function TextPage({ text }: { text: Record<Language, PageText> }) {
  const { language } = useI18n();
  const { title, sections } = text[language];
  useTitle(title);
  return (
    <PageShell actions={<LanguageSwitcher />}>
      <article className="wide pt-16">
        <div className="max-w-narrow">
          <h1 className="mb-8 text-display">{title}</h1>
          <div className="space-y-8">
            {sections.map(({ heading, body, links }) => (
              <section key={heading}>
                <h2 className="mb-4 text-h2">{heading}</h2>
                <p className="max-w-prose text-body text-ink-muted">{body}</p>
                {links && (
                  <div className="mt-4 flex flex-wrap gap-x-6 gap-y-2">
                    {links.map(({ label, href }) => (
                      <a
                        key={href}
                        href={href}
                        target="_blank"
                        rel="noreferrer"
                        className={LINK_CLASS}
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                )}
              </section>
            ))}
          </div>
          {appConfig.contactEmail && (
            <a href={`mailto:${appConfig.contactEmail}`} className={`mt-4 ${LINK_CLASS}`}>
              {appConfig.contactEmail}
            </a>
          )}
        </div>
      </article>
    </PageShell>
  );
}
