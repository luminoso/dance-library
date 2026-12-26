import { Link } from "@tanstack/react-router";
import { Link as LinkIcon, Search } from "lucide-react";
import { useLayoutEffect, useRef, useState } from "react";
import type { Move } from "@shared/types";
import { useI18n } from "@/lib/i18n";
import { formatTimestamp } from "@/lib/video-draft";
import { IconButton, iconButtonClass } from "./ui/button";

/** The moves in order of time, with a marker that slides to the one playing. */
export function MoveRail({
  moves,
  playingId,
  onSeek,
  onCopyLink,
}: {
  moves: Move[];
  playingId: string | undefined;
  onSeek: (seconds: number) => void;
  onCopyLink: (move: Move) => void;
}) {
  const { t } = useI18n();
  const listRef = useRef<HTMLUListElement>(null);
  const [marker, setMarker] = useState<{ top: number; height: number } | null>(null);

  // Rows change height at lg, when the font loads and when a name wraps, so an observer on each row
  // measures again, but never scrolls.
  // Only the rail's own scroll box from lg moves to the playing row; the page never does.
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!list || playingId === undefined) {
      setMarker(null);
      return;
    }
    const playingRow = () => list.querySelector('[aria-current="true"]')?.closest("li");
    const measure = () => {
      const row = playingRow();
      setMarker(row ? { top: row.offsetTop, height: row.offsetHeight } : null);
    };
    measure();
    const row = playingRow();
    if (row && list.scrollHeight > list.clientHeight) {
      const bottom = row.offsetTop + row.offsetHeight;
      if (row.offsetTop < list.scrollTop) list.scrollTop = row.offsetTop;
      else if (bottom > list.scrollTop + list.clientHeight) {
        list.scrollTop = bottom - list.clientHeight;
      }
    }
    const observer = new ResizeObserver(measure);
    for (const item of list.children) observer.observe(item);
    return () => observer.disconnect();
  }, [playingId, moves]);

  return (
    <ul
      ref={listRef}
      className="relative transition duration-entrance motion-safe:scroll-smooth lg:max-h-[60vh] lg:overflow-y-auto lg:pr-2 max-lg:portrait:**:scroll-mt-[calc(56.25vw+1rem)] starting:opacity-0"
    >
      {moves.map((move) => {
        const isPlaying = move.id === playingId;
        const time = formatTimestamp(move.timestamp);
        const showVideos = t("videoPlayer.showVideosWithMove", { move: move.name });
        return (
          <li
            key={move.id}
            className="flex items-center border-t border-hairline first:border-t-0 lg:gap-1"
          >
            <button
              type="button"
              onClick={() => onSeek(move.timestamp)}
              aria-label={t("videoPlayer.goToMove", { time, move: move.name })}
              aria-current={isPlaying ? "true" : undefined}
              className={`group flex min-w-0 grow items-baseline gap-4 py-3 text-left transition lg:focus-visible:-outline-offset-2 ${isPlaying ? "text-signal" : ""}`}
            >
              <span
                className={`w-12 shrink-0 text-right text-small tabular-nums transition ${isPlaying ? "font-semibold" : "text-ink-muted group-hover:text-ink"}`}
              >
                {time}
              </span>
              <span
                className={`min-w-0 text-body wrap-break-word transition ${isPlaying ? "font-semibold" : "text-ink"}`}
              >
                {move.name}
              </span>
            </button>
            <IconButton
              label={t("videoPlayer.copyLink", { time, move: move.name })}
              onClick={() => onCopyLink(move)}
            >
              <LinkIcon className="size-5" />
            </IconButton>
            <Link
              to="/"
              search={{ move: move.name }}
              aria-label={showVideos}
              title={showVideos}
              className={iconButtonClass()}
            >
              <Search className="size-5" />
            </Link>
          </li>
        );
      })}
      {marker && (
        // Not `motion-safe:transition-transform`: it resets the duration, since `duration-layout` does not set `--tw-duration`.
        <li
          aria-hidden="true"
          className="absolute top-0 left-0 w-0.5 bg-signal transition-opacity duration-layout motion-safe:[transition-property:opacity,transform] starting:opacity-0"
          style={{ height: marker.height, transform: `translateY(${marker.top}px)` }}
        />
      )}
    </ul>
  );
}
