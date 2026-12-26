import { createFileRoute, Outlet } from "@tanstack/react-router";
import { useEffect, useRef } from "react";
import { LoadError } from "@/components/load-error";
import { PageShell } from "@/components/page-shell";
import { SignIn } from "@/components/sign-in";
import { UserShell } from "@/components/user-shell";
import { useI18n } from "@/lib/i18n";
import { focusHeading } from "@/lib/page";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_app")({
  codeSplitGroupings: [],
  component: SignedIn,
});

/** The pages behind the sign-in. The address stays, so a link to a video opens it after signing in. */
function SignedIn() {
  const { t } = useI18n();
  const { session, checkAgain } = useSession();

  const wasSignedOut = useRef(false);
  useEffect(() => {
    if (session.state === "signed_in" && wasSignedOut.current) focusHeading();
    wasSignedOut.current = session.state === "signed_out";
  }, [session.state]);

  switch (session.state) {
    case "loading":
      return (
        <PageShell>
          <output className="sr-only">{t("common.loading")}</output>
        </PageShell>
      );
    case "failed":
      return (
        <PageShell>
          <div className="wide py-8">
            <LoadError error={session.error} onRetry={() => void checkAgain()} />
          </div>
        </PageShell>
      );
    case "signed_out":
      return <SignIn notice={session.notice} />;
    case "signed_in":
      return (
        <UserShell user={session.user}>
          <Outlet />
        </UserShell>
      );
  }
}
