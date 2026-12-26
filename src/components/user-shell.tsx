import { useQuery } from "@tanstack/react-query";
import { Link, useLocation } from "@tanstack/react-router";
import { LogOut, Plus, UserRound } from "lucide-react";
import { lazy, Suspense, type ReactNode } from "react";
import type { User } from "@shared/types";
import { useI18n } from "@/lib/i18n";
import { useLastSearch } from "@/lib/last-search";
import { usersQuery } from "@/lib/queries";
import { useSession } from "@/lib/session";
import { LanguageSwitcher } from "./language-switcher";
import { PageShell } from "./page-shell";
import { buttonClass, IconButton, iconButtonClass } from "./ui/button";
import { tabClass } from "./ui/looks";

const AccountMenu = lazy(() => import("./account-menu"));

/** Neutral, so the header keeps amber for the current tab. */
export function PendingCount() {
  const { t } = useI18n();
  const { data } = useQuery(usersQuery);
  const count = data?.data.filter((user) => user.status === "pending").length ?? 0;
  if (count === 0) return null;
  return (
    // relative keeps the sr-only suffix inside a scrolling tab row.
    <span className="relative flex h-5 min-w-5 items-center justify-center rounded-full bg-raised px-1 text-micro font-semibold text-ink tabular-nums">
      {count}
      <span className="sr-only"> {t("admin.waitingForApproval")}</span>
    </span>
  );
}

/** Around every page of a signed-in user. Below lg the account sits behind one button. */
export function UserShell({ user, children }: { user: User; children: ReactNode }) {
  const { t } = useI18n();
  const { signOut } = useSession();
  const isAdmin = user.role === "admin";
  return (
    <PageShell
      actions={
        <div className="flex shrink-0 items-center gap-2 lg:gap-4">
          {isAdmin && (
            <Link
              to="/admin/upload"
              aria-label={t("app.uploadVideo")}
              title={t("app.uploadVideo")}
              className={buttonClass({ variant: "secondary", size: "sm" })}
            >
              <Plus className="size-5" />
              <span className="hidden sm:inline">{t("app.uploadVideo")}</span>
            </Link>
          )}
          <Suspense
            fallback={
              <span className={`${iconButtonClass()} lg:hidden`}>
                <UserRound className="size-6" aria-hidden="true" />
              </span>
            }
          >
            <AccountMenu user={user} />
          </Suspense>
          <div className="hidden items-center gap-4 lg:flex">
            <p className="flex items-center gap-2" title={user.email}>
              <UserRound className="size-6 text-ink-muted" aria-hidden="true" />
              <span className="max-w-48 truncate font-semibold">{user.name}</span>
            </p>
            {isAdmin && (
              <SectionTabs className="gap-2 border-b border-hairline" tabClassName="-mb-px" />
            )}
            <LanguageSwitcher />
            <IconButton label={t("app.logout")} onClick={() => void signOut()}>
              <LogOut className="size-6" />
            </IconButton>
          </div>
        </div>
      }
      nav={
        isAdmin && (
          <div className="border-b border-hairline bg-surface lg:hidden">
            <SectionTabs className="wide" tabClassName="-mb-px min-h-11 grow basis-1/2" />
          </div>
        )
      }
    >
      {children}
    </PageShell>
  );
}

function SectionTabs({ className, tabClassName }: { className: string; tabClassName: string }) {
  const { t } = useI18n();
  const inAdmin = useLocation({ select: ({ pathname }) => pathname.startsWith("/admin") });
  const tab = (isActive: boolean) =>
    tabClass(
      isActive,
      `inline-flex items-center justify-center gap-2 px-4 py-2 focus-visible:-outline-offset-2 ${tabClassName}`,
    );
  return (
    <nav aria-label={t("app.mainNav")} className={`flex ${className}`}>
      <Link
        to="/"
        search={useLastSearch()}
        aria-current={inAdmin ? undefined : "true"}
        className={tab(!inAdmin)}
      >
        {t("app.public")}
      </Link>
      <Link to="/admin/upload" aria-current={inAdmin ? "true" : undefined} className={tab(inAdmin)}>
        {t("app.admin")}
        <PendingCount />
      </Link>
    </nav>
  );
}
