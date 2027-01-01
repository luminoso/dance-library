import { useQuery } from "@tanstack/react-query";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Check, Plus } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import type { NewVideoResponse, VideoInput } from "@shared/types";
import { DiscardGuard } from "@/components/discard-guard";
import { MissingFields } from "@/components/missing-fields";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/field";
import { Panel } from "@/components/ui/panel";
import { toast } from "@/lib/toast";
import { VideoDraftFields } from "@/components/video-draft-fields";
import { api } from "@/lib/api";
import { errorKey } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { useTitle } from "@/lib/page";
import { taxonomyQuery, useWrite } from "@/lib/queries";
import { useVideoDraft } from "@/lib/use-video-draft";
import {
  emptyDraft,
  formatTimestamp,
  getYoutubeVideoId,
  isDraftChanged,
  missingForUpload,
  TIMESTAMP_PATTERN,
  uploadLength,
  videoFromDraft,
} from "@/lib/video-draft";
import { useYouTubePlayer } from "@/lib/youtube";

export const Route = createFileRoute("/_app/admin/upload")({ component: Upload });

function Upload() {
  const { t } = useI18n();
  useTitle(t("uploadForm.title"));
  const navigate = useNavigate();
  const [link, setLink] = useState("");
  const [typedLength, setTypedLength] = useState("");
  const controls = useVideoDraft(emptyDraft);
  const { draft, initial } = controls;
  const { data: taxonomy } = useQuery(taxonomyQuery);
  const isSaved = useRef(false);

  const youtubeVideoId = getYoutubeVideoId(link);
  // The preview player also reports the length, which YouTube does not give any other way.
  const { hostRef, player, isLoading } = useYouTubePlayer(youtubeVideoId ?? undefined);
  const reportedLength = Math.floor(player?.getDuration() ?? 0);
  const videoLength = uploadLength(reportedLength, typedLength);
  const missing = missingForUpload({
    draft,
    youtubeVideoId,
    durationLoading: isLoading,
    videoLength,
  });

  const add = useWrite(async (input: VideoInput) => {
    const { newVideo } = await api<NewVideoResponse>("/videos", { method: "POST", body: input });
    isSaved.current = true;
    toast.success(t("toasts.videoAdded"));
    await navigate({ to: "/video/$id", params: { id: newVideo.id } });
  });

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (missing.length > 0 || !youtubeVideoId || add.isPending) return;
    add.mutate({ ...videoFromDraft(draft, taxonomy), youtubeVideoId, videoLength });
  };

  return (
    <Panel>
      <h1 className="mb-6 text-display">{t("uploadForm.title")}</h1>
      <form onSubmit={submit} noValidate className="space-y-6">
        <fieldset disabled={add.isPending} className="space-y-6">
          <div>
            <Label htmlFor="upload-link">{t("uploadForm.youtubeUrlLabel")}</Label>
            <Input
              type="url"
              id="upload-link"
              value={link}
              onChange={(event) => {
                if (getYoutubeVideoId(event.target.value) !== youtubeVideoId) setTypedLength("");
                setLink(event.target.value);
              }}
              className="mt-1 block w-full"
              placeholder={t("uploadForm.youtubeUrlPlaceholder")}
              aria-describedby={link && !youtubeVideoId ? "upload-link-error" : undefined}
            />
            {link && !youtubeVideoId && (
              <p id="upload-link-error" role="alert" className="mt-2 text-small text-error">
                {t("uploadForm.errors.invalidUrl")}
              </p>
            )}
          </div>

          {youtubeVideoId && (
            <div ref={hostRef} className="aspect-video overflow-hidden rounded-control bg-black" />
          )}

          <VideoDraftFields
            layout="upload"
            controls={controls}
            player={player}
            afterDate={
              youtubeVideoId &&
              (reportedLength > 0 ? (
                <p className="mt-2 flex items-center gap-2 text-small text-ok tabular-nums">
                  <Check className="size-5" aria-hidden="true" />
                  {t("uploadForm.durationLabel")}: {formatTimestamp(reportedLength)}
                </p>
              ) : (
                <>
                  <Label htmlFor="upload-duration" className="mt-4">
                    {t("uploadForm.durationLabel")}
                  </Label>
                  <Input
                    id="upload-duration"
                    value={typedLength}
                    onChange={(event) => setTypedLength(event.target.value)}
                    placeholder="MM:SS"
                    pattern={TIMESTAMP_PATTERN}
                    aria-describedby="upload-duration-hint"
                    className="mt-1 block w-full tabular-nums"
                  />
                  <output
                    id="upload-duration-hint"

                    className="mt-2 block text-small text-ink-muted"
                  >
                    {t(isLoading ? "uploadForm.loadingDuration" : "uploadForm.durationNotReported")}
                  </output>
                </>
              ))
            }
          />
        </fieldset>

        <div>
          <MissingFields idPrefix="upload" controls={controls} missing={missing} />
          {add.error && (
            <p role="alert" className="text-small text-error">
              {t(errorKey(add.error))}
            </p>
          )}
          <div className="flex justify-end gap-4 pt-4">
            <Button
              variant="secondary"
              className="max-sm:px-4"
              onClick={() => void navigate({ to: "/" })}
              disabled={add.isPending}
            >
              {t("common.cancel")}
            </Button>
            <Button
              type="submit"
              className="max-sm:px-4"
              icon={<Plus className="size-5" />}
              pending={add.isPending}
              disabled={missing.length > 0}
            >
              {t(add.isPending ? "uploadForm.submitting" : "uploadForm.submitButton")}
            </Button>
          </div>
        </div>
      </form>
      <DiscardGuard
        of="uploadForm"
        isChanged={() => !isSaved.current && (Boolean(link) || isDraftChanged(draft, initial))}
      />
    </Panel>
  );
}
