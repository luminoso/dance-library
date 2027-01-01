import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Pencil, Trash2, TriangleAlert } from "lucide-react";
import { Fragment, lazy, Suspense, useId, useMemo, useState } from "react";
import type { Move, Video } from "@shared/types";
import { isYoutubeVideoId } from "@shared/youtube-id";
import { LoadError } from "@/components/load-error";
import { MoveRail } from "@/components/move-rail";
import { Button, buttonClass } from "@/components/ui/button";
import { Bar, Panel } from "@/components/ui/panel";
import { CardSkeleton, GRID_CLASS, PLAYER_FRAME_ID, VideoCard } from "@/components/video-card";
import { BACK_LINK_CLASS, tabClass } from "@/components/ui/looks";
import { toast } from "@/lib/toast";
import { formatDay } from "@/lib/dates";
import { errorKey, hasCode } from "@/lib/errors";
import { useI18n } from "@/lib/i18n";
import { useLastSearch, wayBack } from "@/lib/last-search";
import { focusHeading, scrollToTopOf, useTitle } from "@/lib/page";
import { eventsQuery, videoQuery, videosQuery } from "@/lib/queries";
import { sortMoves } from "@/lib/rail";
import { videoSearch, VIDEOS_PER_PAGE } from "@/lib/search";
import { useUser } from "@/lib/session";
import { usePlayback } from "@/lib/use-playback";
import { useViewCount } from "@/lib/use-view-count";
import { formatTimestamp } from "@/lib/video-draft";
import { useYouTubePlayer } from "@/lib/youtube";

export const Route = createFileRoute("/_app/video/$id")({
  // Loading it on the tap would hold up the thumbnail's move into the player.
  codeSplitGroupings: [],
  validateSearch: videoSearch,
  // Another video is another page, not the same one with new data.
  remountDeps: ({ params }) => params,
  component: VideoPage,
});

// Only admins need these, and students are most of the visits.
const loadEditor = () => import("@/components/video-editor");
const VideoEditor = lazy(async () => ({ default: (await loadEditor()).VideoEditor }));
const DeleteVideoDialog = lazy(async () => ({ default: (await loadEditor()).DeleteVideoDialog }));

const SPEEDS = [0.25, 0.5, 0.75, 1, 1.25];
const NO_MOVES: Move[] = [];
// The player takes the whole screen here and cannot stay in sight beside the moves, so a tap goes back to it.
const LANDSCAPE_PHONE = "(width < 64rem) and (orientation: landscape)";

// Below lg the moves panel follows the player; from lg it spans both rows of the right column,
// and the 1fr row takes its extra height so the info panel stays under the player.
const LAYOUT_CLASS =
  "grid gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:grid-rows-[auto_1fr] lg:gap-x-8";
const SIDE_CLASS = "p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1";
// As tall as the tallest player (PAGE_CLASS), so Save is on the screen from the start, and stays there when the page scrolls.
const EDIT_CLASS =
  "lg:sticky lg:top-4 lg:flex lg:max-h-[calc(100svh-185px)] lg:flex-col lg:self-start";
// 185px = header 73 + py-8 top 32 + back row 24 + mb-6 24 + bottom 32; 24rem = 22rem moves column + 2rem gap; 48px = wide's side padding
const PAGE_CLASS =
  "wide py-8 max-lg:landscape:pt-2 lg:max-w-[min(1536px,calc((100svh-185px)*16/9+24rem+48px))]";
// A library card's thumbnail morphs into this frame (view-transition-name: player). Below lg it runs edge to edge and
// sticks to the top in portrait, and in landscape it is centred and capped to the screen height.
const FRAME_CLASS =
  "relative z-10 -mx-4 aspect-video overflow-hidden rounded-control transition [view-transition-name:player] max-lg:landscape:mx-auto max-lg:landscape:w-full max-lg:landscape:max-w-[calc(100svh*16/9)] max-lg:portrait:sticky max-lg:portrait:top-0 max-lg:portrait:rounded-none md:-mx-6 lg:col-start-1 lg:mx-0";

function VideoPage() {
  const { t, language } = useI18n();
  const { id } = Route.useParams();
  const { t: opensAt = 0 } = Route.useSearch();
  const user = useUser();
  const isAdmin = user.role === "admin";
  const queryClient = useQueryClient();
  const { data, error, refetch, isFetching, isPlaceholderData } = useQuery(
    videoQuery(id, queryClient),
  );
  const [isEditing, setIsEditing] = useState(false);
  const [editRound, setEditRound] = useState(0);
  const [isDeleting, setIsDeleting] = useState(false);
  const loopRangeId = useId();
  const isMissing = hasCode(error, "not_found");
  // The copy from before goes too, except under an open edit, whose draft can still be read there.
  const video = isMissing && !isEditing ? undefined : data;

  const moves = useMemo(() => (video ? sortMoves(video.moves) : NO_MOVES), [video]);
  const youtubeId =
    video && isYoutubeVideoId(video.youtubeVideoId) ? video.youtubeVideoId : undefined;
  const { hostRef, player, hasFailed } = useYouTubePlayer(youtubeId, opensAt);
  const playback = usePlayback({ player, moves, videoLength: video?.videoLength ?? 0, opensAt });
  // Admins are not counted.
  useViewCount({ player: isAdmin ? null : player, videoId: id, userId: user.id });

  const name = video && (video.title || video.danceName);
  const heading = name ?? t(isMissing ? "videoPlayer.notFound" : "videoPlayer.loading");
  useTitle(heading);

  const copyLink = async ({ timestamp }: Move) => {
    const url = new URL(`/video/${encodeURIComponent(id)}`, location.origin);
    if (timestamp >= 1) url.searchParams.set("t", String(Math.floor(timestamp)));
    try {
      await navigator.clipboard.writeText(url.href);
      toast.success(t("videoPlayer.linkCopied", { time: formatTimestamp(timestamp) }));
    } catch {
      toast.error(t("videoPlayer.linkFailed"));
    }
  };

  const loadNewVersion = async () => {
    const { error } = await refetch();
    if (error) return toast.error(t(errorKey(error)));
    setEditRound((round) => round + 1);
    focusHeading();
  };

  const isPlayerMissing = video && (hasFailed || !youtubeId);

  // The frame keeps its place while the video loads, so React keeps its element: a view transition is
  // skipped if its named element leaves the page mid-morph.
  return (
    <div className={PAGE_CLASS}>
      <Link
        to="/"
        search={useLastSearch()}
        state={wayBack()}
        viewTransition
        className={`mb-6 max-lg:landscape:mb-2 ${BACK_LINK_CLASS}`}
      >
        <ArrowLeft className="size-6" aria-hidden="true" />
        {t("videoPlayer.backToLibrary")}
      </Link>
      {/* On a phone the moves panel precedes the title, so the heading sits here and the visible title is hidden from screen readers. */}
      <h1 className="sr-only">{heading}</h1>

      {!video && error ? (
        isMissing ? (
          <Panel className="p-8">
            <h2 className="text-h2" aria-hidden="true">
              {heading}
            </h2>
            <p className="mt-2 text-body text-ink-muted">{t("videoPlayer.notFoundBody")}</p>
          </Panel>
        ) : (
          <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
        )
      ) : (
        <div className={LAYOUT_CLASS} aria-busy={!video}>
          <div
            id={PLAYER_FRAME_ID}
            className={`${FRAME_CLASS} ${video ? "bg-black" : "bg-skeleton"}`}
          >
            <div ref={hostRef} className="size-full" />
            {isPlayerMissing && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-raised p-4 text-center">
                <p role="alert" className="flex items-center gap-2 text-body text-ink">
                  <TriangleAlert className="size-5 shrink-0 text-ink-muted" aria-hidden="true" />
                  {t(youtubeId ? "videoPlayer.playerFailed" : "library.videoUnavailable")}
                </p>
                {youtubeId && (
                  <a
                    href={`https://www.youtube.com/watch?v=${youtubeId}`}
                    target="_blank"
                    rel="noreferrer"
                    className={buttonClass({ variant: "secondary", size: "sm" })}
                  >
                    {t("videoPlayer.watchOnYouTube")}
                  </a>
                )}
              </div>
            )}
          </div>
          {video ? (
            <>
              <Panel className={`${SIDE_CLASS} ${isEditing ? EDIT_CLASS : ""}`}>
                <div className="mb-4 flex flex-wrap items-center justify-between gap-4 border-b border-hairline pb-4">
                  <h2 className="text-h3 text-ink">
                    {t(isEditing ? "videoPlayer.editingTitle" : "videoPlayer.movesTitle")}
                  </h2>
                  {isAdmin && !isEditing && (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="secondary"
                        size="sm"
                        className="lg:p-2"
                        icon={<Pencil className="size-5" />}
                        // The copy from the list can be older than the video, and saving puts back all of it.
                        disabled={isPlaceholderData}
                        onClick={() => {
                          playback.stopLoop();
                          setIsEditing(true);
                        }}
                        title={t("videoPlayer.editVideo")}
                        aria-label={t("videoPlayer.editVideo")}
                      >
                        <span className="hidden sm:max-lg:inline">{t("common.edit")}</span>
                      </Button>
                      <Button
                        variant="danger"
                        size="sm"
                        className="lg:p-2"
                        icon={<Trash2 className="size-5" />}
                        onClick={() => setIsDeleting(true)}
                        title={t("videoPlayer.deleteVideo")}
                        aria-label={t("videoPlayer.deleteVideo")}
                      >
                        <span className="hidden sm:max-lg:inline">{t("common.delete")}</span>
                      </Button>
                    </div>
                  )}
                </div>
                <div className="mb-4 space-y-2">
                  <fieldset
                    aria-label={t("videoPlayer.playbackSpeed")}
                    className="grid w-full max-w-sm grid-cols-5 gap-1"
                  >
                    {SPEEDS.map((rate) => (
                      <button
                        key={rate}
                        type="button"
                        onClick={() => playback.setSpeed(rate)}
                        aria-pressed={playback.speed === rate}
                        className={tabClass(
                          playback.speed === rate,
                          "min-h-11 py-2 tabular-nums lg:min-h-0",
                        )}
                      >
                        {rate.toLocaleString(language)}x
                      </button>
                    ))}
                  </fieldset>
                  {moves.length > 0 && !isEditing && (
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={playback.toggleLoop}
                        aria-pressed={playback.isLooping}
                        aria-describedby={playback.loopBounds ? loopRangeId : undefined}
                        className={tabClass(playback.isLooping, "min-h-11 px-4 py-2 lg:min-h-0")}
                      >
                        {t("videoPlayer.loopMove")}
                      </button>
                      {playback.loopBounds && (
                        <span id={loopRangeId} className="text-small text-ink-muted tabular-nums">
                          {t("videoPlayer.loopRange", {
                            start: formatTimestamp(playback.loopBounds.start),
                            end: formatTimestamp(playback.loopBounds.end),
                          })}
                        </span>
                      )}
                    </div>
                  )}
                </div>
                {isEditing ? (
                  <Suspense fallback={<Bar className="h-60 w-full" />}>
                    <VideoEditor
                      key={editRound}
                      video={video}
                      player={player}
                      onClose={() => setIsEditing(false)}
                      onLoadNewVersion={() => void loadNewVersion()}
                      isLoading={isFetching}
                    />
                  </Suspense>
                ) : moves.length > 0 ? (
                  <MoveRail
                    moves={moves}
                    playingId={playback.playingId}
                    onSeek={(seconds) => {
                      playback.seek(seconds);
                      if (matchMedia(LANDSCAPE_PHONE).matches) {
                        scrollToTopOf(hostRef.current);
                      }
                    }}
                    onCopyLink={(move) => void copyLink(move)}
                  />
                ) : (
                  <p className="text-body text-ink-muted">{t("videoPlayer.noMoves")}</p>
                )}
              </Panel>

              <Panel className="p-6 lg:self-start max-lg:portrait:**:scroll-mt-[calc(56.25vw+1rem)]">
                <p aria-hidden="true" className="text-h1 wrap-break-word text-ink lg:text-display">
                  {name}
                </p>
                <About video={video} language={language} />
                {video.description && !isEditing && (
                  <p className="mt-4 max-w-[65ch] text-body whitespace-pre-wrap text-ink-muted">
                    {video.description}
                  </p>
                )}
              </Panel>
            </>
          ) : (
            <SkeletonPanels />
          )}
        </div>
      )}

      {video?.event && !isEditing && <OtherVideos id={id} event={video.event} />}

      {isDeleting && video && (
        <Suspense>
          <DeleteVideoDialog video={video} onClose={() => setIsDeleting(false)} />
        </Suspense>
      )}
    </div>
  );
}

function About({ video, language }: { video: Video; language: string }) {
  const { t } = useI18n();
  const context = [
    video.title && video.danceName,
    video.event && (
      <>
        {t("videoPlayer.event")}:{" "}
        <Link
          to="/"
          search={{ category: `event:${video.event}` }}
          className="text-ink underline decoration-hairline underline-offset-4 transition hover:decoration-ink"
        >
          {video.event}
        </Link>
      </>
    ),
    video.classLevel && `${t("videoPlayer.classLevel")}: ${video.classLevel}`,
  ].filter(Boolean);
  return (
    <>
      {context.length > 0 && (
        <p className="mt-1 text-small text-ink-muted">
          {context.map((part, index) => (
            <Fragment key={index}>
              {index > 0 && " · "}
              {part}
            </Fragment>
          ))}
        </p>
      )}
      {video.date && (
        <p className="mt-1 text-small text-ink-muted tabular-nums">
          {formatDay(video.date, language, { year: "numeric", month: "long", day: "numeric" })}
        </p>
      )}
    </>
  );
}

/** The rest of the event, or nothing when the video is alone in it. */
function OtherVideos({ id, event }: { id: string; event: string }) {
  const { t } = useI18n();
  const search = { category: `event:${event}` };
  const { data, error, refetch, isFetching } = useQuery(videosQuery(search));
  const others = data?.paginatedVideos.data.filter((video) => video.id !== id);
  const total = data?.paginatedVideos.total ?? 0;
  // The timeline may know already, and then nothing shows up only to go away.
  const isAlone = useQueryClient()
    .getQueryData(eventsQuery.queryKey)
    ?.events.some(({ name, count }) => name === event && count === 1);
  if (others ? others.length === 0 : isAlone) return null;
  return (
    <section className="mt-8" aria-busy={isFetching}>
      {others || error ? (
        <h2 className="mb-4 text-h2 text-ink">{t("videoPlayer.otherVideos")}</h2>
      ) : (
        <Bar className="mb-4 h-6 w-64" />
      )}
      {others ? (
        <>
          <div className={`${GRID_CLASS} transition duration-entrance starting:opacity-0`}>
            {others.map((video) => (
              <VideoCard key={video.id} video={video} heading="h3" />
            ))}
          </div>
          {total > VIDEOS_PER_PAGE && (
            <Link
              to="/"
              search={search}
              className={buttonClass({ variant: "secondary", className: "mt-8 tabular-nums" })}
            >
              {t("videoPlayer.allOfEvent", { count: total })}
            </Link>
          )}
        </>
      ) : error ? (
        <LoadError error={error} onRetry={() => void refetch()} isRetrying={isFetching} />
      ) : (
        <div className={GRID_CLASS}>
          {Array.from({ length: 4 }, (_, index) => (
            <CardSkeleton key={index} />
          ))}
        </div>
      )}
    </section>
  );
}

const SkeletonPanels = () => (
  <>
    <Panel className={SIDE_CLASS}>
      <Bar className="mb-4 h-5 w-2/3" />
      <div className="flex flex-col gap-3">
        {Array.from({ length: 5 }, (_, index) => (
          <div key={index} className="flex items-center gap-4">
            <Bar className="h-4 w-12 shrink-0" />
            <Bar className="h-4 grow" />
          </div>
        ))}
      </div>
    </Panel>
    <Panel className="flex flex-col gap-2 p-6 lg:self-start">
      <Bar className="h-6 w-1/2" />
      <Bar className="h-4 w-1/3" />
    </Panel>
  </>
);
