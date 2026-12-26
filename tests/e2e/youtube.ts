import type { BrowserContext, Page } from "@playwright/test";
import type { YouTubePlayer } from "../../src/lib/youtube.ts";

declare global {
  interface Window {
    /** The player on the page, for what a person would do inside YouTube's frame. */
    fakePlayer?: YouTubePlayer & { time: number };
  }
}

/** Runs in the page in place of YouTube's own script. Like YouTube, it says 0 until it has played. */
function fakeScript() {
  const [ENDED, PLAYING, CUED] = [0, 1, 5];
  const LENGTH = 600;
  function Player(
    host: HTMLElement,
    {
      videoId,
      playerVars,
      events,
    }: ConstructorParameters<NonNullable<typeof window.YT>["Player"]>[1],
  ) {
    let state = CUED;
    let rate = 1;
    const clock = setInterval(() => {
      if (state !== PLAYING) return;
      player.time = Math.min(LENGTH, player.time + 0.1 * rate);
      if (player.time === LENGTH) state = ENDED;
    }, 100);
    // From YouTube's address, so the content security policy has to allow it.
    const frame = document.createElement("iframe");
    frame.src = `https://www.youtube.com/embed/${videoId}`;
    frame.title = "YouTube video player";
    frame.width = frame.height = "100%";
    const player = {
      time: 0,
      getCurrentTime: () => player.time,
      getDuration: () => LENGTH,
      getPlayerState: () => state,
      getPlaybackRate: () => rate,
      setPlaybackRate: (next: number) => void (rate = next),
      seekTo: (seconds: number) => {
        player.time = seconds;
        state = PLAYING;
      },
      playVideo: () => {
        if (state === CUED) player.time = playerVars.start ?? 0;
        state = PLAYING;
      },
      destroy: () => {
        clearInterval(clock);
        frame.remove();
        window.fakePlayer = undefined;
      },
    };
    frame.onload = () => {
      window.fakePlayer = player;
      events.onReady({ target: player });
    };
    host.replaceWith(frame);
    return player;
  }
  window.YT = { Player: Player as unknown as NonNullable<typeof window.YT>["Player"] };
  window.onYouTubeIframeAPIReady?.();
}

const embed = `<!doctype html><html lang="en"><title>Fake player</title><body style="background: #000"></body></html>`;
const picture = `<svg xmlns="http://www.w3.org/2000/svg" width="480" height="360"><path fill="#333" d="M0 0h480v360H0z"/></svg>`;

/** No test depends on YouTube: its script, its frame and its pictures come from here. */
export async function fakeYouTube(context: BrowserContext) {
  await context.route(
    /^https:\/\/(www\.youtube\.com|i\.ytimg\.com|img\.youtube\.com)\//,
    (route) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/iframe_api") {
        return route.fulfill({ contentType: "text/javascript", body: `(${fakeScript})()` });
      }
      if (pathname.startsWith("/embed/")) {
        return route.fulfill({ contentType: "text/html", body: embed });
      }
      return route.fulfill({ contentType: "image/svg+xml", body: picture });
    },
  );
}

/** Seconds into the video, or undefined before the player is there. */
export const playerTime = (page: Page) => page.evaluate(() => window.fakePlayer?.time);

export const pressPlay = (page: Page) => page.evaluate(() => window.fakePlayer?.playVideo());

export const skipTo = (page: Page, seconds: number) =>
  page.evaluate((time) => void (window.fakePlayer!.time = time), seconds);
