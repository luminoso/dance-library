import { Link } from "@tanstack/react-router";
import { CircleAlert, TriangleAlert } from "lucide-react";
import { useRef, type MouseEvent } from "react";
import type { Video } from "@shared/types";
import { isYoutubeVideoId } from "@shared/youtube-id";
import { formatDay } from "@/lib/dates";
import { useI18n } from "@/lib/i18n";
import { moveStart } from "@/lib/rail";
import { useUser } from "@/lib/session";
import { formatTimestamp } from "@/lib/video-draft";
import { Badge, Bar } from "./ui/panel";

export const GRID_CLASS = "grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4";
/** The one link in a card covers it, and the card takes its focus ring. */
export const CARD_CLASS =
  "relative flex flex-col overflow-hidden rounded-control border border-hairline bg-surface transition hover:border-ink-muted has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-2 has-[a:focus-visible]:outline-signal";
export const CARD_LINK_CLASS = "after:absolute after:inset-0 focus-visible:outline-hidden";
export const MAX_CHIPS = 4;

export const Thumbnail = ({ youtubeVideoId }: { youtubeVideoId: string }) => (
  <img
    src={`https://img.youtube.com/vi/${youtubeVideoId}/hqdefault.jpg`}
    alt=""
    loading="lazy"
    className="size-full object-cover"
  />
);

export const PLAYER_FRAME_ID = "player-frame";

/** Turns a card's thumbnail into the player when its link opens the video. */
export function useThumbnailMorph() {
  const thumbnail = useRef<HTMLDivElement>(null);
  // Named on click only: the player frame has the same name, and a name must be unique on the page.
  const nameThumbnail = (event: MouseEvent) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    // The page of a video has cards too, and there the frame gives its name away.
    document.getElementById(PLAYER_FRAME_ID)?.style.setProperty("view-transition-name", "none");
    thumbnail.current?.style.setProperty("view-transition-name", "player");
  };
  return { thumbnail, nameThumbnail };
}

/** `move` is the Move the library is filtered by: the card opens the video where it is taught. */
export function VideoCard({
  video,
  move,
  heading: Heading = "h2",
}: {
  video: Video;
  move?: string;
  heading?: "h2" | "h3";
}) {
  const { language, t } = useI18n();
  const isAdmin = useUser().role === "admin";
  const { thumbnail, nameThumbnail } = useThumbnailMorph();
  const hasVideo = isYoutubeVideoId(video.youtubeVideoId);
  const hiddenMoves = video.moves.length - MAX_CHIPS;
  const meta = [
    video.title && video.danceName,
    video.date && formatDay(video.date, language),
    video.videoLength > 0 && formatTimestamp(video.videoLength),
  ].filter(Boolean);
  const categories = [video.event, video.classLevel].filter(Boolean);

  return (
    <article className={CARD_CLASS}>
      <div ref={thumbnail} className="relative aspect-video w-full overflow-hidden bg-base">
        {hasVideo ? (
          <Thumbnail youtubeVideoId={video.youtubeVideoId} />
        ) : (
          <div className="flex size-full flex-col items-center justify-center gap-2 bg-raised p-4 text-center text-small text-ink-muted">
            <TriangleAlert className="size-12" aria-hidden="true" />
            <p>{t(isAdmin ? "library.missingVideoId" : "library.videoUnavailable")}</p>
            {isAdmin && <p className="text-micro">{t("library.clickToFix")}</p>}
          </div>
        )}
        <div className="absolute inset-x-2 top-2 flex flex-wrap justify-end gap-2">
          {!hasVideo && isAdmin && (
            // On the page's own ground: a tint over a thumbnail well would lose its contrast.
            <span className="mr-auto rounded-full bg-surface">
              <Badge tone="error">
                <CircleAlert className="mr-2 inline size-3" aria-hidden="true" />
                {t("library.needsFix")}
              </Badge>
            </span>
          )}
          {categories.map((category) => (
            <Badge key={category}>{category}</Badge>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2 p-4">
        <Heading className="line-clamp-2 text-h2 wrap-break-word text-ink">
          <Link
            to="/video/$id"
            params={{ id: video.id }}
            search={{ t: moveStart(video.moves, move) }}
            viewTransition
            onClick={nameThumbnail}
            className={CARD_LINK_CLASS}
          >
            {video.title || video.danceName}
          </Link>
        </Heading>
        {meta.length > 0 && (
          <p className="text-small text-ink-muted tabular-nums">{meta.join(" · ")}</p>
        )}
        {video.description && (
          <p className="line-clamp-2 text-small text-ink-muted">{video.description}</p>
        )}
        {video.moves.length > 0 ? (
          <>
            <p className="text-micro text-ink-muted">{t("library.moves")}</p>
            <div className="flex flex-wrap gap-2">
              {video.moves.slice(0, MAX_CHIPS).map(({ id, name }) => (
                <Badge key={id} tone="strong">
                  {name}
                </Badge>
              ))}
              {hiddenMoves > 0 && (
                <Badge className="tabular-nums">{t("library.more", { count: hiddenMoves })}</Badge>
              )}
            </div>
          </>
        ) : (
          <p className="text-small text-ink-muted">{t("library.noMovesRecorded")}</p>
        )}
      </div>
    </article>
  );
}

/** Two title bars because a YouTube title can wrap to two lines; the rest match the card. */
const VIDEO_BARS = ["h-6 w-full", "h-6 w-2/3", "h-5 w-1/2", "h-9 w-full", "h-4 w-1/4", "h-6 w-3/4"];

export const CardSkeleton = ({ bars = VIDEO_BARS }: { bars?: string[] }) => (
  <div className="overflow-hidden rounded-control border border-hairline bg-surface">
    <div className="aspect-video w-full bg-skeleton" />
    <div className="flex flex-col gap-2 p-4">
      {bars.map((bar) => (
        <Bar key={bar} className={bar} />
      ))}
    </div>
  </div>
);
