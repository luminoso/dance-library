import { useQuery } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import type { Count } from "@shared/types";
import { useI18n } from "@/lib/i18n";
import { taxonomyQuery } from "@/lib/queries";
import type { VideoDraftControls } from "@/lib/use-video-draft";
import {
  ADD_NEW_TAG_VALUE,
  draftAudience,
  formatTimestamp,
  storedName,
  TIMESTAMP_PATTERN,
  videoFromDraft,
} from "@/lib/video-draft";
import type { YouTubePlayer } from "@/lib/youtube";
import { LoadError } from "./load-error";
import { Button, IconButton } from "./ui/button";
import { Input, Label, Textarea } from "./ui/field";
import { Select } from "./ui/select";

const ADD_MOVE_CLASS =
  "flex min-h-11 grow items-center justify-center gap-2 rounded-control p-2 text-small text-ink-muted transition hover:text-ink lg:min-h-0";

/** For a field that opens because of what was just picked: the next thing to do is type in it. */
const focusOnOpen = (field: HTMLInputElement | null) => field?.focus();

type VideoDraftFieldsProps = {
  /** The upload form has room for pairs of fields side by side; the edit panel rules a line between them. */
  layout: "upload" | "edit";
  controls: VideoDraftControls;
  /** Gives a move its time from the video instead of by hand. */
  player: YouTubePlayer | null;
  /** Under the date: the length of the video, or where to type it. */
  afterDate: ReactNode;
};

export function VideoDraftFields({ layout, controls, player, afterDate }: VideoDraftFieldsProps) {
  const { t } = useI18n();
  const { data: taxonomy, error, refetch, isFetching } = useQuery(taxonomyQuery);
  const { draft, updateDraft, updateMove, addMove, removeMove, changeDance } = controls;
  const isUpload = layout === "upload";
  const pairClass = isUpload ? "grid gap-6 lg:grid-cols-2 lg:gap-8" : "space-y-4";
  const sectionClass = isUpload ? "" : "border-t border-hairline pt-4";

  const failure = !taxonomy && error;
  const isRetried = useRef(false);
  // The fields take the place of the notice, and the focus would fall to the page with its button.
  useEffect(() => {
    if (failure || !isRetried.current) return;
    isRetried.current = false;
    document.getElementById(`${layout}-dance`)?.focus();
  }, [failure, layout]);

  if (failure) {
    const retry = () => {
      isRetried.current = true;
      void refetch();
    };
    return <LoadError error={failure} onRetry={retry} isRetrying={isFetching} />;
  }

  const { danceName, classLevel } = videoFromDraft(draft, taxonomy);
  // In the order of the taxonomy, which decides between two spellings of one name.
  const danceMoves = (taxonomy?.moves ?? [])
    .filter((move) => move.dance === danceName)
    .map((move) => move.name);
  // A new video has no moves to offer before it has a dance.
  const waitsForDance = isUpload && !draft.danceName;
  const timeNow = player && (() => formatTimestamp(Math.floor(player.getCurrentTime())));

  /** Under a typed name: the one in use that the video gets in its place. */
  const existingName = (typed: string, names: string[]) => {
    const name = storedName(typed, names);
    return (
      <output className="block text-small text-ink-muted">
        {name !== typed.trim() && (
          <span className="mt-2 block">{t("uploadForm.existingName", { name })}</span>
        )}
      </output>
    );
  };

  /** A select over the names in use, with a field under it when a new one is added. */
  const nameField = (field: {
    id: string;
    label: string;
    names: Count[] | undefined;
    selected: string;
    onSelect: (value: string) => void;
    empty: ReactNode;
    addNew: string;
    newLabel: string;
    newName: string;
    onRename: (value: string) => void;
  }) => {
    const id = `${layout}-${field.id}`;
    const isKnown = field.names?.some(({ name }) => name === field.selected);
    return (
      <div className={sectionClass}>
        <Label htmlFor={id}>{field.label}</Label>
        <Select
          id={id}
          className="mt-1 w-full"
          value={field.selected}
          onChange={(event) => field.onSelect(event.target.value)}
        >
          {field.empty}
          {field.selected && field.selected !== ADD_NEW_TAG_VALUE && !isKnown && (
            <option value={field.selected}>{field.selected}</option>
          )}
          {field.names?.map(({ name }) => (
            <option key={name} value={name}>
              {name}
            </option>
          ))}
          <option value={ADD_NEW_TAG_VALUE}>{field.addNew}</option>
        </Select>
        {field.selected === ADD_NEW_TAG_VALUE && (
          <>
            <Input
              id={`${id}-new`}
              ref={focusOnOpen}
              aria-label={field.newLabel}
              placeholder={field.newLabel}
              value={field.newName}
              maxLength={200}
              onChange={(event) => field.onRename(event.target.value)}
              className="mt-2 w-full"
            />
            {existingName(field.newName, field.names?.map(({ name }) => name) ?? [])}
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <div className={pairClass}>
        {nameField({
          id: "dance",
          label: t("uploadForm.danceNameLabel"),
          names: taxonomy?.dances,
          selected: draft.selectedDanceType,
          onSelect: changeDance,
          empty: (
            <option value="" disabled>
              {t("uploadForm.selectDanceStyle")}
            </option>
          ),
          addNew: t("uploadForm.addNewDance"),
          newLabel: t("uploadForm.newDanceLabel"),
          newName: draft.danceName,
          onRename: (danceName) => updateDraft({ danceName }),
        })}
        <div className={sectionClass}>
          <Label htmlFor={`${layout}-date`}>{t("uploadForm.dateLabel")}</Label>
          <Input
            type="date"
            id={`${layout}-date`}
            value={draft.date}
            onChange={(event) => updateDraft({ date: event.target.value })}
            className="mt-1 block w-full tabular-nums"
          />
          {afterDate}
        </div>
      </div>

      <div className={sectionClass}>
        <Label htmlFor={`${layout}-description`}>{t("uploadForm.descriptionLabel")}</Label>
        <Textarea
          id={`${layout}-description`}
          value={draft.description}
          onChange={(event) => updateDraft({ description: event.target.value })}
          rows={isUpload ? 3 : 4}
          maxLength={10_000}
          className="mt-1 block w-full resize-y"
          placeholder={t("uploadForm.descriptionPlaceholder")}
        />
      </div>

      <div>
        <div className={pairClass}>
          {nameField({
            id: "event",
            label: t("videoPlayer.event"),
            names: taxonomy?.events,
            selected: draft.selectedEvent,
            onSelect: (selectedEvent) => updateDraft({ selectedEvent }),
            empty: <option value="">{t("common.none")}</option>,
            addNew: t("uploadForm.addNewEvent"),
            newLabel: t("uploadForm.newEventLabel"),
            newName: draft.newEvent,
            onRename: (newEvent) => updateDraft({ newEvent }),
          })}
          {nameField({
            id: "class",
            label: t("videoPlayer.classLevel"),
            names: taxonomy?.classLevels,
            selected: draft.selectedClassLevel,
            onSelect: (selectedClassLevel) => updateDraft({ selectedClassLevel }),
            empty: <option value="">{t("common.none")}</option>,
            addNew: t("uploadForm.addNewClassLevel"),
            newLabel: t("uploadForm.newClassLevelLabel"),
            newName: draft.newClassLevel,
            onRename: (newClassLevel) => updateDraft({ newClassLevel }),
          })}
        </div>
        <output className="mt-2 block text-small text-ink-muted">
          {t(`uploadForm.audience.${draftAudience(draft)}`, {
            classLevel: classLevel ?? "",
          })}
        </output>
      </div>

      <div className={sectionClass}>
        <h2 className="mb-2 text-h3">{t("uploadForm.movesTitle")}</h2>
        <div className="@container space-y-3">
          {draft.moves.map((move, index) => {
            const id = `${layout}-move-${index}`;
            const number = index + 1;
            const isKnown = danceMoves.includes(move.selectedMove);
            return (
              <fieldset
                key={move.id}
                aria-label={t("uploadForm.moveNameLabel", { number })}
                className="flex min-w-0 flex-wrap items-start gap-2 rounded-control border border-hairline p-2"
              >
                <div className="min-w-0 grow basis-full @md:basis-0">
                  <Select
                    id={id}
                    look="compact"
                    className="w-full"
                    aria-label={t("uploadForm.moveNameLabel", { number })}
                    value={move.selectedMove}
                    disabled={waitsForDance}
                    onChange={(event) =>
                      updateMove(index, { selectedMove: event.target.value, newMoveName: "" })
                    }
                  >
                    <option value="" disabled>
                      {t(waitsForDance ? "uploadForm.selectDanceFirst" : "uploadForm.selectMove")}
                    </option>
                    {move.selectedMove && move.selectedMove !== ADD_NEW_TAG_VALUE && !isKnown && (
                      <option value={move.selectedMove}>{move.selectedMove}</option>
                    )}
                    {danceMoves.map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                    <option value={ADD_NEW_TAG_VALUE}>{t("uploadForm.addNewMove")}</option>
                  </Select>
                  {move.selectedMove === ADD_NEW_TAG_VALUE && (
                    <>
                      <Input
                        id={`${id}-new`}
                        ref={focusOnOpen}
                        look="compact"
                        aria-label={t("uploadForm.newMoveLabel", { number })}
                        placeholder={t("uploadForm.newMoveLabel", { number })}
                        value={move.newMoveName}
                        maxLength={200}
                        onChange={(event) => updateMove(index, { newMoveName: event.target.value })}
                        className="mt-2 block w-full"
                      />
                      {existingName(move.newMoveName, danceMoves)}
                    </>
                  )}
                </div>
                <Input
                  id={`${id}-time`}
                  look="compact"
                  value={move.timestamp}
                  onChange={(event) => updateMove(index, { timestamp: event.target.value })}
                  placeholder="MM:SS"
                  pattern={TIMESTAMP_PATTERN}
                  aria-label={t("uploadForm.moveTimeLabel", { number })}
                  className="w-24 tabular-nums"
                />
                {timeNow && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      updateMove(index, { timestamp: timeNow() });
                      flash(document.getElementById(`${id}-time`));
                    }}
                    aria-label={t("uploadForm.moveTimeNow", { number })}
                    title={t("uploadForm.moveTimeNow", { number })}
                  >
                    {t("uploadForm.now")}
                  </Button>
                )}
                <IconButton
                  label={t("videoPlayer.removeMove", { number })}
                  destructive
                  className="ml-auto @md:ml-0"
                  onClick={() => {
                    removeMove(index);
                    // The button goes with its row, and focus would fall back to the top of the page.
                    document.getElementById(`${layout}-add-move`)?.focus();
                  }}
                >
                  <Trash2 className="size-5" />
                </IconButton>
              </fieldset>
            );
          })}
        </div>
        <div className="mt-2 flex flex-wrap gap-2">
          <button
            type="button"
            id={`${layout}-add-move`}
            onClick={() => addMove()}
            className={ADD_MOVE_CLASS}
          >
            <Plus className="size-5" aria-hidden="true" /> {t("videoPlayer.addMove")}
          </button>
          {timeNow && (
            <button type="button" onClick={() => addMove(timeNow())} className={ADD_MOVE_CLASS}>
              <Plus className="size-5" aria-hidden="true" /> {t("uploadForm.addMoveNow")}
            </button>
          )}
        </div>
      </div>
    </>
  );
}

/** Hairline, not raised, which barely differs from the field's fill; fades back over --duration-entrance on the shared easing. */
const flash = (field: HTMLElement | null) =>
  field?.animate(
    [
      {
        backgroundColor: getComputedStyle(field).getPropertyValue("--color-hairline"),
        offset: 0,
      },
    ],
    { duration: 180, easing: "cubic-bezier(.2, 0, 0, 1)" },
  );
