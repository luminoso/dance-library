import { useBlocker } from "@tanstack/react-router";
import { useI18n } from "@/lib/i18n";
import { ConfirmDialog } from "./ui/dialog";

export function DiscardDialog({
  of,
  onDiscard,
  onClose,
}: {
  of: "uploadForm" | "videoPlayer";
  onDiscard: () => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  return (
    <ConfirmDialog
      title={t(`${of}.discardModal.title`)}
      confirmLabel={t("uploadForm.discardModal.confirm")}
      cancelLabel={t("uploadForm.discardModal.keepEditing")}
      destructive
      onConfirm={onDiscard}
      onClose={onClose}
    >
      <p className="text-body text-ink-muted">{t(`${of}.discardModal.description`)}</p>
    </ConfirmDialog>
  );
}

/** Asks before leaving a page with a changed draft. Closing the tab gets the browser's own question. */
export function DiscardGuard({
  of,
  isChanged,
}: {
  of: "uploadForm" | "videoPlayer";
  isChanged: () => boolean;
}) {
  const { status, proceed, reset } = useBlocker({
    shouldBlockFn: ({ current, next }) => current.pathname !== next.pathname && isChanged(),
    enableBeforeUnload: isChanged,
    withResolver: true,
  });
  return status === "blocked" && <DiscardDialog of={of} onDiscard={proceed} onClose={reset} />;
}
