import { RotateCcw } from "lucide-react";
import { errorKey } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { Button } from "./ui/button";
import { Panel } from "./ui/panel";

/** Something should be here and could not be read. Not for "not found" or "nothing here yet". */
export function LoadError({
  error,
  onRetry,
  isRetrying = false,
}: {
  error: unknown;
  onRetry: () => void;
  isRetrying?: boolean;
}) {
  const { t } = useI18n();
  return (
    <Panel role="alert" className="p-8">
      <h2 className="text-h2 text-ink">{t("errors.title")}</h2>
      <p className="mt-2 text-body text-ink-muted">{t(errorKey(error))}</p>
      <Button
        variant="secondary"
        className="mt-6"
        icon={<RotateCcw className="size-5" />}
        pending={isRetrying}
        onClick={onRetry}
      >
        {t("common.tryAgain")}
      </Button>
    </Panel>
  );
}
