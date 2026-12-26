import type { Move } from "../../shared/types.ts";

export type LoopBounds = { start: number; end: number };

/** Player states of the YouTube IFrame API. */
export const PLAYER = { unstarted: -1, ended: 0, playing: 1, cued: 5 } as const;

export const sortMoves = (moves: Move[]): Move[] =>
  [...moves].sort((a, b) => a.timestamp - b.timestamp);

/** The Move being taught at a time: the last one whose timestamp has passed. */
export const playingMove = (sortedMoves: Move[], time: number): Move | undefined =>
  sortedMoves.findLast((move) => move.timestamp <= time);

/**
 * The playing Move's span by the rail's rule: to the next later Move, else the video's end, else 30 seconds.
 * Before the first Move, that of the first.
 */
export const moveLoopBounds = (
  sortedMoves: Move[],
  time: number,
  duration: number,
): LoopBounds | null => {
  const start = (playingMove(sortedMoves, time) ?? sortedMoves[0])?.timestamp;
  if (start === undefined) return null;
  const next = sortedMoves.find((move) => move.timestamp > start)?.timestamp;
  return { start, end: next ?? (duration > start ? duration : start + 30) };
};

/** One reading of the clock while a Move loops: the time the rail shows, and whether to seek back to the start. */
export const loopStep = (
  bounds: LoopBounds,
  { time, state, rate }: { time: number; state: number; rate: number },
): { time: number; restart: boolean } => {
  // A paused player is never resumed. A faster rate covers more video between readings, so the
  // margin before the end grows with it.
  const reachedEnd = state === PLAYER.playing && time >= bounds.end - 0.25 * rate;
  // The start, not the time read, so the rail never lights the next Move for a reading.
  if (reachedEnd || state === PLAYER.ended) return { time: bounds.start, restart: true };
  // A seek lands on a keyframe, often just before the start, so the rail stays on the looped Move.
  const justBefore = time > bounds.start - 1 && time < bounds.start;
  return { time: justBefore ? bounds.start : time, restart: false };
};

/** Before it first plays, a player can report 0 although it is going to open at another second. */
export const clockTime = (time: number, state: number, opensAt: number): number =>
  state === PLAYER.unstarted || state === PLAYER.cued ? opensAt : time;

/** The second a card opens its video at while the library is filtered by a Move. */
export const moveStart = (moves: Move[], name: string | undefined): number | undefined => {
  if (!name) return undefined;
  const taught = sortMoves(moves).find((move) => move.name.toLowerCase() === name.toLowerCase());
  return (taught && Math.floor(taught.timestamp)) || undefined;
};
