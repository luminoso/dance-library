import { useEffect } from "react";
import type { SuccessResponse, ViewInput } from "@shared/types";
import { api } from "./api";
import { isView, readCountedViews } from "./counted-views";
import { PLAYER } from "./rail";
import type { YouTubePlayer } from "./youtube";

const STORAGE_KEY = "countedViews";

// A browser that blocks storage still counts, and the server drops most of the repeats.
function countedToday(userId: string) {
  let stored: string | null = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    // See above.
  }
  return readCountedViews(stored, new Date().toISOString().slice(0, 10), userId);
}

/** Nobody asked for it, so a failure stays silent and the next time the video opens tries again. */
async function reportView(videoId: string, userId: string) {
  if (countedToday(userId).videoIds.includes(videoId)) return;
  try {
    const body: ViewInput = { videoId };
    await api<SuccessResponse>("/videos/view", { method: "POST", body });
    // Read again, because another tab may have counted a video in the meantime.
    const counted = countedToday(userId);
    counted.videoIds.push(videoId);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(counted));
  } catch {
    // See above.
  }
}

/** Tells the library once when a person has viewed the video. Without a player it does nothing. */
export function useViewCount({
  player,
  videoId,
  userId,
}: {
  player: YouTubePlayer | null;
  videoId: string;
  userId: string;
}) {
  useEffect(() => {
    if (!player) return;
    let seconds = 0;
    const timer = setInterval(() => {
      const state = player.getPlayerState();
      if (state === PLAYER.playing) seconds++;
      if (!isView(seconds, state, player.getDuration())) return;
      clearInterval(timer);
      void reportView(videoId, userId);
    }, 1000);
    return () => clearInterval(timer);
  }, [player, videoId, userId]);
}
