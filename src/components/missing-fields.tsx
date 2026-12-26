import { Fragment } from "react";
import { useI18n } from "@/lib/i18n";
import type { VideoDraftControls } from "@/lib/use-video-draft";
import { ADD_NEW_TAG_VALUE, moveProblem, type MissingField } from "@/lib/video-draft";

/** Names what still blocks saving; each name moves focus to its field in VideoDraftFields. */
export function MissingFields({
  idPrefix,
  controls: { draft },
  missing,
}: {
  idPrefix: string;
  controls: VideoDraftControls;
  missing: MissingField[];
}) {
  const { t } = useI18n();

  const fieldId = (field: MissingField): string => {
    switch (field) {
      case "youtubeLink":
        return `${idPrefix}-link`;
      case "durationLoading":
      case "duration":
        return `${idPrefix}-duration`;
      case "dance":
        return `${idPrefix}-dance${draft.selectedDanceType === ADD_NEW_TAG_VALUE ? "-new" : ""}`;
      case "date":
        return `${idPrefix}-date`;
      case "classLevel":
        return `${idPrefix}-class-new`;
      case "event":
        return `${idPrefix}-event-new`;
      case "moveName": {
        const index = draft.moves.findIndex((move) => moveProblem(move) === field);
        const isNew = draft.moves[index]?.selectedMove === ADD_NEW_TAG_VALUE;
        return `${idPrefix}-move-${index}${isNew ? "-new" : ""}`;
      }
      case "moveTime":
        return `${idPrefix}-move-${draft.moves.findIndex((move) => moveProblem(move) === field)}-time`;
    }
  };

  return (
    <div aria-live="polite">
      {missing.length > 0 && (
        <p className="text-small text-ink-muted">
          {t("uploadForm.missing.label")}{" "}
          {missing.map((field, index) => (
            <Fragment key={field}>
              {index > 0 && <span aria-hidden="true"> · </span>}
              <button
                type="button"
                onClick={() => document.getElementById(fieldId(field))?.focus()}
                className="py-1 text-left text-ink underline decoration-hairline underline-offset-4 transition hover:decoration-ink"
              >
                {t(`uploadForm.missing.${field}`)}
              </button>
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}
