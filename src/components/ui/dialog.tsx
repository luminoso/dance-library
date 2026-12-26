import { Dialog as Base } from "@base-ui/react/dialog";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { errorKey } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { focusHeading } from "@/lib/page";
import { Button } from "./button";

/**
 * Asks before something happens. Enter confirms. While `onConfirm` runs nothing closes the dialog; it
 * closes when that is done, and stays with what was typed when it fails or answers "stay".
 */
export function ConfirmDialog({
  title,
  confirmLabel,
  cancelLabel,
  destructive = false,
  canConfirm = true,
  onConfirm,
  onClose,
  children,
}: {
  title: string;
  confirmLabel: string;
  cancelLabel?: string;
  destructive?: boolean;
  canConfirm?: boolean;
  onConfirm: () => Promise<unknown> | void;
  onClose: () => void;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [isPending, setIsPending] = useState(false);
  const [failure, setFailure] = useState<string>();

  // The focus goes back to what opened the dialog, which can be gone by then, as the row of an approved user is.
  useEffect(
    () => () =>
      void requestAnimationFrame(() => {
        if (document.activeElement === document.body) focusHeading();
      }),
    [],
  );

  const confirm = async (event: FormEvent) => {
    event.preventDefault();
    if (!canConfirm || isPending) return;
    setIsPending(true);
    setFailure(undefined);
    try {
      if ((await onConfirm()) !== "stay") onClose();
    } catch (error) {
      setFailure(errorKey(error));
    }
    setIsPending(false);
  };

  return (
    <Base.Root open onOpenChange={(open) => !open && !isPending && onClose()}>
      <Base.Portal>
        <Base.Backdrop className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm transition duration-entrance starting:opacity-0" />
        <Base.Viewport className="fixed inset-0 z-50 flex overflow-y-auto overscroll-contain p-4">
          <Base.Popup className="m-auto w-full max-w-dialog rounded-control border border-hairline bg-raised p-6 shadow-overlay outline-hidden transition duration-entrance starting:opacity-0">
            <Base.Title className="mb-4 text-h2 wrap-anywhere">{title}</Base.Title>
            <form onSubmit={confirm} noValidate>
              {children}
              {failure && (
                <p role="alert" className="mt-4 text-small text-error">
                  {t(failure)}
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-4 pt-6">
                <Button variant="secondary" onClick={onClose} disabled={isPending}>
                  {cancelLabel ?? t("common.cancel")}
                </Button>
                <Button
                  type="submit"
                  variant={destructive ? "danger" : "primary"}
                  pending={isPending}
                  disabled={!canConfirm}
                >
                  {confirmLabel}
                </Button>
              </div>
            </form>
          </Base.Popup>
        </Base.Viewport>
      </Base.Portal>
    </Base.Root>
  );
}
