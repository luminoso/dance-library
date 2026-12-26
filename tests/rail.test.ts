import assert from "node:assert/strict";
import test from "node:test";
import {
  clockTime,
  loopStep,
  moveLoopBounds,
  moveStart,
  PLAYER,
  playingMove,
  sortMoves,
} from "../src/lib/rail.ts";

const moves = [
  { id: "a", name: "Basic", timestamp: 10 },
  { id: "b", name: "Copa", timestamp: 40 },
  { id: "c", name: "Dip", timestamp: 40 },
  { id: "d", name: "Shine", timestamp: 70 },
];

test("the rail sorts by time and leaves the video's own list alone", () => {
  const given = [moves[3]!, moves[0]!];
  assert.deepEqual(
    sortMoves(given).map(({ id }) => id),
    ["a", "d"],
  );
  assert.equal(given[0]!.id, "d");
});

test("the playing move is the last one that has started", () => {
  const rows: [number, string | undefined][] = [
    [0, undefined],
    [9.9, undefined],
    [10, "a"],
    [39.9, "a"],
    [40, "c"],
    [500, "d"],
  ];
  for (const [time, id] of rows) assert.equal(playingMove(moves, time)?.id, id, `at ${time}`);
});

test("a loop runs from the playing move to the next later one", () => {
  assert.deepEqual(moveLoopBounds(moves, 25, 100), { start: 10, end: 40 });
  assert.deepEqual(moveLoopBounds(moves, 10, 100), { start: 10, end: 40 });
});

test("moves on the same second share one loop up to the next later move", () => {
  assert.deepEqual(moveLoopBounds(moves, 40, 100), { start: 40, end: 70 });
  assert.deepEqual(moveLoopBounds(moves, 55, 100), { start: 40, end: 70 });
});

test("the last move loops to the end of the video", () => {
  assert.deepEqual(moveLoopBounds(moves, 80, 120), { start: 70, end: 120 });
});

test("the last move loops for 30 seconds when the length is unknown or too short", () => {
  assert.deepEqual(moveLoopBounds(moves, 80, 0), { start: 70, end: 100 });
  assert.deepEqual(moveLoopBounds(moves, 80, 70), { start: 70, end: 100 });
  assert.deepEqual(moveLoopBounds(moves, 80, 60), { start: 70, end: 100 });
});

test("before the first move the first one loops, and without moves nothing does", () => {
  assert.deepEqual(moveLoopBounds(moves, 5, 100), { start: 10, end: 40 });
  assert.equal(moveLoopBounds([], 50, 100), null);
});

test("a loop goes back shortly before its end, sooner the faster it plays", () => {
  const bounds = { start: 10, end: 40 };
  const at = (time: number, rate = 1, state: number = PLAYER.playing) =>
    loopStep(bounds, { time, state, rate });
  assert.deepEqual(at(39.7), { time: 39.7, restart: false });
  assert.deepEqual(at(39.75), { time: 10, restart: true });
  assert.deepEqual(at(39.75, 0.25), { time: 39.75, restart: false });
  assert.deepEqual(at(39.7, 1.25), { time: 10, restart: true });
});

test("a loop starts over from an ended player and never resumes a paused one", () => {
  const bounds = { start: 70, end: 100 };
  const paused = 2;
  assert.equal(loopStep(bounds, { time: 100, state: PLAYER.ended, rate: 1 }).restart, true);
  assert.equal(loopStep(bounds, { time: 100, state: paused, rate: 1 }).restart, false);
});

test("a seek that lands just before the looped move stays on it", () => {
  const bounds = { start: 40, end: 70 };
  const at = (time: number) => loopStep(bounds, { time, state: PLAYER.playing, rate: 1 }).time;
  assert.equal(at(39.4), 40);
  assert.equal(at(39), 39);
  assert.equal(at(41), 41);
});

test("until the player has played, the rail shows the second the video opens at", () => {
  assert.equal(clockTime(0, PLAYER.unstarted, 83), 83);
  assert.equal(clockTime(0, PLAYER.cued, 83), 83);
  assert.equal(clockTime(2, PLAYER.playing, 83), 2);
});

test("a card opens at the first time the filtered move is taught", () => {
  const taught = [
    { id: "x", name: "Copa", timestamp: 90 },
    { id: "y", name: "Copa", timestamp: 40.6 },
    { id: "z", name: "Basic", timestamp: 0 },
  ];
  assert.equal(moveStart(taught, "copa"), 40);
  assert.equal(moveStart(taught, "Dip"), undefined);
  assert.equal(moveStart(taught, undefined), undefined);
  // The start of the video needs no time in the address.
  assert.equal(moveStart(taught, "Basic"), undefined);
});
