import { useEffect, useRef, useState } from "react";
import { useI18n } from "@/lib/i18n";
import { focusHeading, useTitle } from "@/lib/page";
import { useSession } from "@/lib/session";
import { GoogleIcon } from "./google-icon";
import { LanguageSwitcher } from "./language-switcher";
import { PageShell } from "./page-shell";
import { Button } from "./ui/button";
import { Panel } from "./ui/panel";

/** Stands in for any page while nobody approved is signed in, so the address waits for them. */
export function SignIn({ notice }: { notice?: "pending" | "rejected" | "expired" }) {
  const { t } = useI18n();
  const { signIn, signOut, checkAgain, isEntering } = useSession();
  const [isChecking, setIsChecking] = useState(false);
  const refusal = notice === "expired" ? undefined : notice;
  const title = t(refusal ? `login.${refusal}.title` : "login.title");
  useTitle(title);

  // The button that changed the outcome is gone, so the heading takes the focus and says the new one.
  const shown = useRef(notice);
  useEffect(() => {
    if (shown.current === notice) return;
    shown.current = notice;
    focusHeading();
  }, [notice]);

  return (
    <PageShell actions={<LanguageSwitcher />}>
      <div className="flex justify-center p-4 pt-16">
        <Panel className="w-full max-w-dialog space-y-6 p-8">
          <div>
            <h1 className="text-display">{title}</h1>
            {notice && (
              <p className="mt-4 text-body text-ink-muted">
                {t(refusal ? `login.${refusal}.body` : "errors.signed_out")}
              </p>
            )}
          </div>
          {refusal ? (
            <div className="flex flex-wrap gap-4">
              {refusal === "pending" && (
                <Button
                  variant="secondary"
                  pending={isChecking}
                  onClick={async () => {
                    setIsChecking(true);
                    await checkAgain();
                    setIsChecking(false);
                  }}
                >
                  {t("login.pending.checkAgain")}
                </Button>
              )}
              <Button variant="secondary" onClick={() => void signOut()}>
                {t("login.useAnotherAccount")}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <p className="text-ink-muted">{t("login.instructions")}</p>
              <button
                type="button"
                onClick={() => void signIn()}
                disabled={isEntering}
                className="flex w-full items-center gap-4 rounded-control border border-hairline bg-raised p-4 font-medium text-ink transition hover:border-ink-muted disabled:text-ink-disabled disabled:hover:border-hairline"
              >
                <GoogleIcon />
                {isEntering ? t("common.loading") : t("login.signInWith", { provider: "Google" })}
              </button>
            </div>
          )}
        </Panel>
      </div>
    </PageShell>
  );
}
