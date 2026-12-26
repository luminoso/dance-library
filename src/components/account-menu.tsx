import { Popover } from "@base-ui/react/popover";
import { LogOut, UserRound } from "lucide-react";
import type { User } from "@shared/types";
import { useI18n } from "@/lib/i18n";
import { useSession } from "@/lib/session";
import { LanguageSwitcher } from "./language-switcher";
import { iconButtonClass } from "./ui/button";
import { POPUP_CLASS } from "./ui/looks";

export default function AccountMenu({ user }: { user: User }) {
  const { t } = useI18n();
  const { signOut } = useSession();
  return (
    <Popover.Root>
      <Popover.Trigger
        aria-label={t("app.accountMenu")}
        title={t("app.accountMenu")}
        className={`${iconButtonClass()} lg:hidden`}
      >
        <UserRound className="size-6" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="end" sideOffset={4} className="z-40">
          <Popover.Popup aria-label={t("app.accountMenu")} className={`${POPUP_CLASS} max-w-72`}>
            <div className="mb-1 flex flex-col gap-2 border-b border-hairline px-3 pt-2 pb-3">
              <p className="text-small font-semibold wrap-anywhere text-ink">{user.name}</p>
              <p className="text-micro wrap-anywhere text-ink-muted">{user.email}</p>
              <LanguageSwitcher />
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-small text-ink transition hover:bg-surface focus-visible:-outline-offset-2"
            >
              <LogOut className="size-5" aria-hidden="true" />
              {t("app.logout")}
            </button>
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
