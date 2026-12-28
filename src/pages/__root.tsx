import {
  createRootRoute,
  Link,
  Outlet,
  useRouter,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect } from "react";
import { LanguageSwitcher } from "@/components/language-switcher";
import { LoadError } from "@/components/load-error";
import { PageShell } from "@/components/page-shell";
import { buttonClass } from "@/components/ui/button";
import { Panel } from "@/components/ui/panel";
import { useI18n } from "@/lib/i18n";
import { cardLeft, rememberPlace } from "@/lib/last-search";
import { focusHeading, useTitle } from "@/lib/page";

export const Route = createRootRoute({
  component: Root,
  notFoundComponent: NotFound,
  errorComponent: Crashed,
});

function Root() {
  const router = useRouter();
  useEffect(
    () =>
      router.subscribe("onBeforeLoad", ({ fromLocation, toLocation }) => {
        if (fromLocation) rememberPlace(fromLocation, toLocation);
      }),
    [router],
  );
  useEffect(
    () =>
      // A filter changes the address too, and must not take the focus from its field.
      router.subscribe("onRendered", ({ fromLocation, toLocation, pathChanged }) => {
        if (!fromLocation || !pathChanged) return;
        const card = cardLeft(toLocation);
        // From the heading, the next Tab would scroll the library back to its top.
        if (card) card.focus({ preventScroll: true });
        else focusHeading();
      }),
    [router],
  );
  return <Outlet />;
}

/** A bug, or a page from before an update that asks for a file the site no longer has. Both start over. */
function Crashed({ error }: ErrorComponentProps) {
  return (
    <main className="wide py-8">
      <LoadError error={error} onRetry={() => location.reload()} />
    </main>
  );
}

function NotFound() {
  const { t } = useI18n();
  useTitle(t("app.notFound.title"));
  return (
    <PageShell actions={<LanguageSwitcher />}>
      <div className="wide py-8">
        <Panel className="p-8">
          <h1 className="text-display">{t("app.notFound.title")}</h1>
          <p className="mt-2 text-body text-ink-muted">{t("app.notFound.body")}</p>
          <Link to="/" className={buttonClass({ variant: "secondary", className: "mt-6" })}>
            {t("app.notFound.link")}
          </Link>
        </Panel>
      </div>
    </PageShell>
  );
}
