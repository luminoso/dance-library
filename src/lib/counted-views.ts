import { PLAYER } from "./rail.ts";

const VIEW_SECONDS = 10;

/** Whether what was played makes a View: 10 seconds, or all of a video that has no more. */
export const isView = (seconds: number, state: number, duration: number): boolean =>
  seconds >= VIEW_SECONDS ||
  // One second of slack, because the player is asked once a second.
  (state === PLAYER.ended && seconds > 0 && duration < VIEW_SECONDS + 1);

/**
 * The views of today, kept in this browser only, so a reload or a second tab does not count them again.
 * The server keeps no such list (docs/adr/0009).
 */
type CountedViews = { day: string; userId: string; videoIds: string[] };

/** What the browser had stored, or an empty list on another day or for another person. */
export function readCountedViews(stored: string | null, day: string, userId: string): CountedViews {
  try {
    const counted = JSON.parse(stored ?? "null") as CountedViews | null;
    if (counted?.day === day && counted.userId === userId && Array.isArray(counted.videoIds)) {
      return counted;
    }
  } catch {
    // Not ours, so it starts over.
  }
  return { day, userId, videoIds: [] };
}
