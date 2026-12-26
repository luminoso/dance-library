import test from "node:test";
import assert from "node:assert/strict";
import type { DanceVideo, FilterOptions } from "../src/legacy/types.ts";
import {
  initialLibraryState,
  libraryReducer,
  type LibraryState,
} from "../src/legacy/context/libraryReducer.ts";

const video = (id: string): DanceVideo => ({
  id,
  youtubeVideoId: "abcdefghijk",
  danceName: "Salsa",
  date: "2026-01-01T00:00:00.000Z",
  videoLength: 600,
  numberOfMoves: 0,
  moves: [],
  uploadedBy: "Ana",
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
});

const filterOptions = (dance: string): FilterOptions => ({
  dances: [{ name: dance, count: 1 }],
  moves: [],
  classLevels: [],
  events: [],
});

test("a filter change replaces the filters and resets the page", () => {
  const state: LibraryState = { ...initialLibraryState, page: 4 };
  const next = libraryReducer(state, {
    type: "SET_FILTERS",
    payload: { ...initialLibraryState.filters, move: "Copa" },
  });
  assert.equal(next.page, 1);
  assert.equal(next.filters.move, "Copa");
});

test("setting videos replaces the page instead of appending to it", () => {
  const state: LibraryState = {
    ...initialLibraryState,
    videos: [video("old")],
    total: 1,
    filterOptions: filterOptions("Bachata"),
  };
  const next = libraryReducer(state, {
    type: "SET_VIDEOS",
    payload: { videos: [video("new")], total: 12, filterOptions: filterOptions("Salsa") },
  });
  assert.deepEqual(
    next.videos.map((v) => v.id),
    ["new"],
  );
  assert.equal(next.total, 12);
  assert.deepEqual(next.filterOptions.dances, [{ name: "Salsa", count: 1 }]);
});
