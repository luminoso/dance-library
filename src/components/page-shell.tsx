import { Link } from "@tanstack/react-router";
import type { ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { focusHeading } from "@/lib/page";

const YEAR = new Date().getFullYear();

/** The bar with the library's name, the page and the footer, which stays at the foot of a short page. */
export function PageShell({
  actions,
  nav,
  children,
}: {
  /** At the end of the header. */
  actions?: ReactNode;
  /** A row of its own under the header. */
  nav?: ReactNode;
  children: ReactNode;
}) {
  const { t } = useI18n();
  return (
    <div className="flex min-h-screen flex-col">
      <button
        type="button"
        onClick={focusHeading}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-60 focus:rounded-control focus:bg-raised focus:px-4 focus:py-2 focus:text-small focus:font-semibold"
      >
        {t("common.skip")}
      </button>
      <header className="border-b border-hairline bg-surface">
        <div className="wide flex items-center justify-between gap-4 py-4">
          <p className="min-w-0 truncate text-h2 lg:text-h1">
            <Link
              to="/"
              className="transition hover:text-ink-muted focus-visible:-outline-offset-2"
            >
              {t("app.title")}
            </Link>
          </p>
          {actions}
        </div>
      </header>
      {nav}
      <main className="grow pb-16">{children}</main>
      <Footer />
    </div>
  );
}

function Footer() {
  const { t } = useI18n();
  const linkClass = "py-2 transition hover:text-ink";
  return (
    <footer className="border-t border-hairline bg-surface py-2 text-micro text-ink-muted">
      <div className="wide flex flex-wrap items-center gap-x-4">
        <span className="py-2 tabular-nums">{t("footer.copyright", { year: YEAR })}</span>
        <Link to="/privacy" className={linkClass}>
          {t("footer.privacy")}
        </Link>
        <Link to="/terms" className={linkClass}>
          {t("footer.terms")}
        </Link>
        <a
          href="https://github.com/luminoso/dance-library"
          target="_blank"
          rel="noreferrer"
          className={linkClass}
        >
          {t("footer.source")}
        </a>
      </div>
    </footer>
  );
}
