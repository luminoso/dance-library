import { useEffect, useRef, useState } from "react";

/** The part of the YouTube IFrame player the library uses. */
export type YouTubePlayer = {
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  getPlaybackRate(): number;
  setPlaybackRate(rate: number): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  playVideo(): void;
  destroy(): void;
};

type PlayerOptions = {
  width: string;
  height: string;
  videoId: string;
  playerVars: { playsinline: number; rel: number; start: number; hl: string };
  events: { onReady: (event: { target: YouTubePlayer }) => void; onError: () => void };
};

declare global {
  interface Window {
    YT?: { Player: new (host: HTMLElement, options: PlayerOptions) => YouTubePlayer };
    onYouTubeIframeAPIReady?: () => void;
  }
}

const WAIT_MS = 8000;

let loading: Promise<void> | undefined;

function loadYouTube(): Promise<void> {
  loading ??= new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve();
    window.onYouTubeIframeAPIReady = resolve;
    const script = document.createElement("script");
    script.src = "https://www.youtube.com/iframe_api";
    script.onerror = () => {
      // The next page that needs a player tries again.
      loading = undefined;
      script.remove();
      reject(new Error("YouTube did not load"));
    };
    document.head.append(script);
  });
  return loading;
}

type Loaded = { videoId: string; player: YouTubePlayer | null; hasFailed: boolean };

/**
 * Puts a player for the video inside `hostRef`. It has failed when YouTube reports an error or gives no
 * player within 8 seconds; a player that comes later still counts.
 */
export function useYouTubePlayer(videoId: string | undefined, opensAt = 0) {
  const hostRef = useRef<HTMLDivElement>(null);
  const start = useRef(opensAt);
  // Holds the video's id, so a new link never shows the previous video's player, not even for one render.
  const [loaded, setLoaded] = useState<Loaded | null>(null);

  useEffect(() => {
    if (!videoId) return;
    let isActive = true;
    let instance: YouTubePlayer | undefined;
    // The API swaps the element it gets for its iframe, so it gets one React does not own.
    const host = document.createElement("div");
    hostRef.current?.append(host);

    const settle = (player: YouTubePlayer | null, hasFailed: boolean) => {
      clearTimeout(timer);
      // A destroyed player can still call back.
      if (isActive) setLoaded({ videoId, player, hasFailed });
    };
    const timer = setTimeout(() => settle(null, true), WAIT_MS);

    loadYouTube().then(
      () => {
        if (!isActive || !window.YT) return;
        instance = new window.YT.Player(host, {
          width: "100%",
          height: "100%",
          videoId,
          playerVars: {
            playsinline: 1,
            rel: 0,
            start: start.current,
            hl: document.documentElement.lang,
          },
          events: {
            onReady: ({ target }) => settle(target, false),
            onError: () => settle(null, true),
          },
        });
      },
      () => settle(null, true),
    );

    return () => {
      isActive = false;
      clearTimeout(timer);
      instance?.destroy();
      host.remove();
    };
  }, [videoId]);

  const current = loaded?.videoId === videoId ? loaded : null;
  return {
    hostRef,
    player: current?.player ?? null,
    hasFailed: current?.hasFailed ?? false,
    isLoading: Boolean(videoId) && !current,
  };
}
