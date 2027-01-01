import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useRef, useState } from "react";
import type { UpdatedVideoResponse, Video, VideoInput } from "@shared/types";
import { isYoutubeVideoId } from "@shared/youtube-id";
import { api } from "@/lib/api";
import { errorKey, hasCode } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { taxonomyQuery, useWrite } from "@/lib/queries";
import { useVideoDraft } from "@/lib/use-video-draft";
import {
  draftFromVideo,
  formatTimestamp,
  getYoutubeVideoId,
  isDraftChanged,
  missingInDraft,
  videoFromDraft,
} from "@/lib/video-draft";
import type { YouTubePlayer } from "@/lib/youtube";
import { DiscardDialog, DiscardGuard } from "./discard-guard";
import { MissingFields } from "./missing-fields";
import { Button } from "./ui/button";
import { ConfirmDialog } from "./ui/dialog";
import { Input, Label } from "./ui/field";
import { toast } from "@/lib/toast";
import { VideoDraftFields } from "./video-draft-fields";

const READ_ONLY_CLASS =
  "mt-1 rounded-control border border-hairline bg-base px-4 py-2 text-small text-ink-muted wrap-anywhere";

/** Takes the place of the moves while an admin edits the video beside it. */
export function VideoEditor({
  video,
  player,
  onClose,
  onLoadNewVersion,
  isLoading,
}: {
  video: Video;
  player: YouTubePlayer | null;
  onClose: () => void;
  /** Starts over from the video as it is now. */
  onLoadNewVersion: () => void;
  isLoading: boolean;
}) {
  const { t } = useI18n();
  const controls = useVideoDraft(() => draftFromVideo(video));
  const { draft, initial } = controls;
  const { data: taxonomy } = useQuery(taxonomyQuery);
  const queryClient = useQueryClient();
  // The page may read the video again while the form is open, and the draft would still be of the old one.
  const [{ updatedAt }] = useState(video);
  // Only a video whose link never worked gets a new one; the rest keep theirs with their moves' times.
  const hasLink = isYoutubeVideoId(video.youtubeVideoId);
  const [link, setLink] = useState("");
  const [isDiscarding, setIsDiscarding] = useState(false);
  const isSaved = useRef(false);

  const youtubeVideoId = hasLink ? video.youtubeVideoId : getYoutubeVideoId(link);
  const missing = missingInDraft(draft);
  if (!youtubeVideoId) missing.unshift("youtubeLink");
  const isChanged = () => !isSaved.current && (Boolean(link) || isDraftChanged(draft, initial));

  const save = useWrite(async (input: VideoInput) => {
    await api<UpdatedVideoResponse>(`/videos/${encodeURIComponent(video.id)}`, {
      method: "PUT",
      body: input,
    });
    isSaved.current = true;
  });
  const handleSave = () => {
    if (!youtubeVideoId) return;
    save.mutate(
      {
        ...videoFromDraft(draft, taxonomy),
        youtubeVideoId,
        videoLength: video.videoLength || 0,
        updatedAt,
      },
      {
        onSuccess: () => {
          toast.success(t("toasts.saved"));
          onClose();
        },
        // The page reads that the video is gone, and says so once the draft is closed.
        onError: (error) => {
          if (hasCode(error, "not_found")) {
            void queryClient.invalidateQueries({ queryKey: ["video", video.id] });
          }
        },
      },
    );
  };

  return (
    <div className="lg:flex lg:min-h-0 lg:flex-col">
      <div className="lg:-mx-1 lg:min-h-0 lg:overflow-y-auto lg:px-1 lg:pb-4">
        <fieldset disabled={save.isPending} className="min-w-0 space-y-4">
          {hasLink ? (
            <div>
              <p className="text-small font-medium text-ink-muted">
                {t("uploadForm.youtubeUrlLabel")}
              </p>
              <p
                className={READ_ONLY_CLASS}
              >{`https://www.youtube.com/watch?v=${youtubeVideoId}`}</p>
            </div>
          ) : (
            <div>
              <Label htmlFor="edit-link">{t("uploadForm.youtubeUrlLabel")}</Label>
              <Input
                type="url"
                id="edit-link"
                value={link}
                onChange={(event) => setLink(event.target.value)}
                placeholder={t("uploadForm.youtubeUrlPlaceholder")}
                className="mt-1 w-full"
              />
              {link && !youtubeVideoId && (
                <p role="alert" className="mt-2 text-small text-error">
                  {t("uploadForm.errors.invalidUrl")}
                </p>
              )}
            </div>
          )}
          <VideoDraftFields
            layout="edit"
            controls={controls}
            player={player}
            afterDate={
              <>
                <p className="mt-4 text-small font-medium text-ink-muted">
                  {t("uploadForm.durationLabel")}
                </p>
                <p className={`${READ_ONLY_CLASS} tabular-nums`}>
                  {formatTimestamp(video.videoLength || 0)}
                </p>
              </>
            }
          />
        </fieldset>
      </div>
      <div className="sticky bottom-0 bg-surface pt-4 pb-2 lg:static lg:border-t lg:border-hairline lg:pb-0">
        <MissingFields idPrefix="edit" controls={controls} missing={missing} />
        {save.error && (
          <p role="alert" className="text-small text-error">
            {t(errorKey(save.error))}
          </p>
        )}
        {hasCode(save.error, "changed") && (
          <Button
            variant="secondary"
            size="sm"
            className="mt-2"
            pending={isLoading}
            onClick={onLoadNewVersion}
          >
            {t("videoPlayer.loadNewVersion")}
          </Button>
        )}
        <div className="flex justify-end gap-4 pt-2">
          <Button
            variant="secondary"
            size="sm"
            disabled={save.isPending}
            onClick={() => (isChanged() ? setIsDiscarding(true) : onClose())}
          >
            {t("common.cancel")}
          </Button>
          <Button
            size="sm"
            onClick={handleSave}
            pending={save.isPending}
            disabled={missing.length > 0}
          >
            {t("videoPlayer.saveChanges")}
          </Button>
        </div>
      </div>
      <DiscardGuard of="videoPlayer" isChanged={isChanged} />
      {isDiscarding && (
        <DiscardDialog
          of="videoPlayer"
          onDiscard={onClose}
          onClose={() => setIsDiscarding(false)}
        />
      )}
    </div>
  );
}

export function DeleteVideoDialog({ video, onClose }: { video: Video; onClose: () => void }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const remove = useWrite(async () => {
    await api(`/videos/${encodeURIComponent(video.id)}`, { method: "DELETE" });
    // First off its page, or that would ask for the deleted video again.
    await navigate({ to: "/" });
    toast.success(t("toasts.videoDeleted"));
  });
  return (
    <ConfirmDialog
      title={t("videoPlayer.deleteModal.title", { videoName: video.title || video.danceName })}
      confirmLabel={t("common.delete")}
      destructive
      onClose={onClose}
      onConfirm={() => remove.mutateAsync()}
    >
      <p className="text-body text-ink-muted">{t("videoPlayer.deleteModal.description")}</p>
      <p className="mt-2 text-body font-semibold text-error">{t("common.undoneWarning")}</p>
    </ConfirmDialog>
  );
}
