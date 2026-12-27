import { createFileRoute, Link, Navigate, Outlet, useLocation } from "@tanstack/react-router";
import {
  ChartColumn,
  ClipboardList,
  Folder,
  Footprints,
  Music,
  Plus,
  UserRoundCheck,
  type LucideIcon,
} from "lucide-react";
import { useEffect, useRef } from "react";
import { TAB_ROW_CLASS, tabClass } from "@/components/ui/looks";
import { PendingCount } from "@/components/user-shell";
import { appConfig } from "@/lib/firebase";
import { useI18n } from "@/lib/i18n";
import { useUser } from "@/lib/session";

export const Route = createFileRoute("/_app/admin")({ component: Admin });

const VIEWS = [
  { to: "/admin/upload", label: "upload", Icon: Plus },
  { to: "/admin/manage-dances", label: "manageDances", Icon: Music },
  { to: "/admin/manage-moves", label: "manageMoves", Icon: Footprints },
  { to: "/admin/manage-categories", label: "manageCategories", Icon: Folder },
  { to: "/admin/manage-users", label: "manageUsers", Icon: UserRoundCheck },
  { to: "/admin/stats", label: "stats", Icon: ChartColumn },
  { to: "/admin/audit-log", label: "auditLog", Icon: ClipboardList },
] as const satisfies { to: string; label: string; Icon: LucideIcon }[];

/** Tables and the statistics take the full column; forms and lists stop at a readable width. */
const WIDE_VIEWS = ["/admin/manage-users", "/admin/stats", "/admin/audit-log"];

function Admin() {
  const { t } = useI18n();
  const isAdmin = useUser().role === "admin";
  const pathname = useLocation({ select: (location) => location.pathname });

  // Below lg the nav is a scrolling tab row, so a view opened from a link may start out of sight.
  // Tabs widen when the font and the pending count arrive, so it scrolls again then.
  // Only the row scrolls: scrollIntoView would move the page as well.
  const navRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const center = () => {
      const current = nav.querySelector('[aria-current="page"]');
      if (!current) return;
      const row = nav.getBoundingClientRect();
      const tab = current.getBoundingClientRect();
      nav.scrollLeft += tab.left - row.left - (row.width - tab.width) / 2;
    };
    center();
    const observer = new ResizeObserver(center);
    for (const tab of nav.children) observer.observe(tab);
    return () => observer.disconnect();
  }, [pathname]);

  if (!isAdmin) return <Navigate to="/" replace />;

  return (
    <div className="wide py-8">
      <div className="flex flex-col gap-8 lg:flex-row">
        <nav
          ref={navRef}
          aria-label={t("app.adminDashboard")}
          className={`flex shrink-0 gap-2 overflow-x-auto ${TAB_ROW_CLASS} lg:w-64 lg:flex-col lg:gap-1 lg:self-start lg:overflow-visible lg:rounded-control lg:border lg:border-hairline lg:bg-surface lg:p-2 lg:shadow-none`}
        >
          {VIEWS.map(({ to, label, Icon }) => (
            <Link
              key={to}
              to={to}
              className={tabClass(
                pathname === to,
                `flex min-h-11 shrink-0 items-center gap-2 px-4 py-2 whitespace-nowrap focus-visible:-outline-offset-2 lg:min-h-0 lg:w-full lg:gap-4 lg:border-b-0 lg:border-l-2 lg:py-3 lg:whitespace-normal lg:focus-visible:outline-offset-2 ${
                  pathname === to ? "" : "lg:font-normal lg:hover:bg-raised"
                }`,
              )}
            >
              <Icon className="hidden size-6 shrink-0 lg:block" aria-hidden="true" />
              <span className="lg:grow">{t(`admin.nav.${label}`)}</span>
              {label === "manageUsers" && <PendingCount />}
            </Link>
          ))}
        </nav>
        <div className={`min-w-0 grow ${WIDE_VIEWS.includes(pathname) ? "" : "max-w-reading"}`}>
          <Outlet />
        </div>
      </div>
      <p className="mt-8 text-micro text-ink-muted tabular-nums">
        {t("admin.footer.version", { version: appConfig.version })}
      </p>
    </div>
  );
}
