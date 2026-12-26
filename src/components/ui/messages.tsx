import { Toast } from "@base-ui/react/toast";
import { CircleCheck, CircleX, Info, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { useI18n } from "@/lib/i18n";
import { openToasts } from "@/lib/toast";

export type Kind = "success" | "error" | "info";

const manager = Toast.createToastManager();
export type Manager = typeof manager;

const ICONS = {
  success: <CircleCheck className="size-6 shrink-0 text-ok" aria-hidden="true" />,
  error: <CircleX className="size-6 shrink-0 text-error" aria-hidden="true" />,
  info: <Info className="size-6 shrink-0 text-ink-muted" aria-hidden="true" />,
};

const Messages = (): ReactNode => (
  <Toast.Provider toastManager={manager}>
    <List />
  </Toast.Provider>
);
export default Messages;

function List() {
  const { t } = useI18n();
  const { toasts } = Toast.useToastManager();
  useEffect(() => openToasts(manager), []);
  return (
    <Toast.Portal>
      <Toast.Viewport
        aria-label={t("toasts.region")}
        className="pointer-events-none fixed right-0 bottom-0 z-60 flex w-full max-w-[calc(var(--container-dialog)+3rem)] flex-col-reverse gap-4 p-4 outline-hidden sm:p-6"
      >
        {toasts.map((message) => (
          <Toast.Root
            key={message.id}
            toast={message}
            swipeDirection="right"
            className="pointer-events-auto translate-x-(--toast-swipe-movement-x) rounded-control border border-hairline bg-raised p-4 shadow-overlay transition duration-entrance data-ending-style:opacity-0 data-ending-style:duration-(--duration-state) data-limited:hidden data-swiping:transition-none motion-safe:data-ending-style:translate-x-full starting:opacity-0"
          >
            <Toast.Content className="flex items-center gap-3">
              {ICONS[message.type as Kind]}
              <Toast.Title render={<p />} className="min-w-0 flex-1 text-small text-ink" />
              <Toast.Close
                aria-label={t("common.close")}
                className="-m-2 shrink-0 rounded-control p-3 text-ink-muted transition hover:bg-surface hover:text-ink"
              >
                <X className="size-4" aria-hidden="true" />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
