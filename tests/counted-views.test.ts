import assert from "node:assert/strict";
import test from "node:test";
import { isView, readCountedViews } from "../src/lib/counted-views.ts";
import { PLAYER } from "../src/lib/rail.ts";

test("a view is 10 seconds of playing, or all of a shorter video", () => {
  assert.equal(isView(9, PLAYER.playing, 600), false);
  assert.equal(isView(10, PLAYER.playing, 600), true);
  assert.equal(isView(6, PLAYER.playing, 7), false);
  assert.equal(isView(6, PLAYER.ended, 7), true);
  // Asked once a second, a video of 10 seconds can end after 9 readings.
  assert.equal(isView(9, PLAYER.ended, 10), true);
  // Somebody jumped to the end.
  assert.equal(isView(3, PLAYER.ended, 600), false);
  assert.equal(isView(0, PLAYER.ended, 7), false);
});

test("the counted videos are those of the same person on the same day", () => {
  const counted = { day: "2026-12-27", userId: "rui", videoIds: ["v1"] };
  const stored = JSON.stringify(counted);
  assert.deepEqual(readCountedViews(stored, "2026-12-27", "rui"), counted);
  const nothing = { day: "2026-12-28", userId: "rui", videoIds: [] };
  assert.deepEqual(readCountedViews(stored, "2026-12-28", "rui"), nothing);
  assert.deepEqual(readCountedViews(stored, "2026-12-27", "sofia").videoIds, []);
  for (const broken of [null, "", "{", "null", "7", '{"day":"2026-12-28","userId":"rui"}']) {
    assert.deepEqual(readCountedViews(broken, "2026-12-28", "rui"), nothing);
  }
});
