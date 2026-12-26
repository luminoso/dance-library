import assert from "node:assert/strict";
import test from "node:test";
import type { DanceVideo } from "../server/firestore.ts";
import { queryVideos, type Filter } from "../server/video-query.ts";
import type { Viewer } from "../server/visibility.ts";

const video = (
  id: string,
  dance_name: string,
  date: string,
  video_length: number,
  moves: string[],
  extra: Partial<DanceVideo> = {},
): DanceVideo => ({
  id,
  youtube_video_id: `yt-${id}`,
  dance_name,
  date,
  video_length,
  number_of_moves: moves.length,
  class_level: "",
  event: "",
  description: "",
  uploaded_by: "u1",
  created_at: date,
  updated_at: date,
  moves: moves.map((name, i) => ({ id: `${id}-m${i}`, name, timestamp: i * 30 })),
  ...extra,
});

const library: DanceVideo[] = [
  video("v1", "Salsa", "2024-01-01", 600, ["Cross Body Lead", "Copa"], {
    description: "filmed at the beach",
  }),
  video("v2", "Salsa", "2024-02-01", 300, ["Copa"], { class_level: "Beginner" }),
  video("v3", "Bachata", "2024-03-01", 900, ["Sensual Wave"], { class_level: "Advanced" }),
  video("v4", "Bachata", "2024-04-01", 1200, ["Sensual Wave", "Dip"], { event: "Congress" }),
  video("v5", "Kizomba", "2024-05-01", 450, ["Saida"], {
    class_level: "Beginner",
    event: "Congress",
  }),
  video("v6", "Salsa", "2024-06-01", 200, [], {
    description: "end of year showcase",
    youtube_title: "Salsa social at the Rooftop",
  }),
];

const admin: Viewer = { role: "admin", status: "approved" };
const beginner: Viewer = {
  role: "user",
  status: "approved",
  allowed_classes: ["Beginner"],
  has_event_access: false,
};

const ids = (viewer: Viewer | null, filter: Filter, page = 1, perPage = 10) =>
  queryVideos(library, viewer, filter, page, perPage).videos.map((v) => v.id);

const names = (facet: { name: string; count: number }[]) =>
  facet.map((f) => `${f.name}:${f.count}`);

test("category filter narrows to one class level", () => {
  assert.deepEqual(ids(admin, { context: "class:Beginner" }), ["v2", "v5"]);
});

test("category filter narrows to one event", () => {
  assert.deepEqual(ids(admin, { context: "event:Congress" }), ["v4", "v5"]);
});

test("category filter is case insensitive", () => {
  assert.deepEqual(ids(admin, { context: "class:beginner" }), ["v2", "v5"]);
});

test("unknown category type matches nothing", () => {
  assert.deepEqual(ids(admin, { context: "nonsense:Beginner" }), []);
});

test("dance filter is case insensitive", () => {
  assert.deepEqual(ids(admin, { danceType: "salsa" }), ["v1", "v2", "v6"]);
});

test("move filter is case insensitive", () => {
  assert.deepEqual(ids(admin, { move: "sensual wave" }), ["v3", "v4"]);
});

const searchRows: [string, string, string[]][] = [
  ["dance name", "bachata", ["v3", "v4"]],
  ["move name", "copa", ["v1", "v2"]],
  ["description", "beach", ["v1"]],
  ["YouTube title", "rooftop", ["v6"]],
  ["no match", "tango", []],
];

for (const [field, needle, expected] of searchRows) {
  test(`free text search over ${field}`, () => {
    assert.deepEqual(ids(admin, { generalSearch: needle }), expected);
  });
}

test("free text search ignores accents, in what is typed and in what is stored", () => {
  const stored = ["Balanço", "BALANCO"].map((move) =>
    video(move, "Samba", "2024-01-01", 60, [move]),
  );
  for (const generalSearch of ["balanco", "Balanço", "BALANÇO"]) {
    const found = queryVideos(stored, admin, { generalSearch }, 1, 10);
    assert.equal(found.total, 2, generalSearch);
  }
});

const sortRows: [string, string[]][] = [
  ["date_desc", ["v6", "v5", "v4", "v3", "v2", "v1"]],
  ["date_asc", ["v1", "v2", "v3", "v4", "v5", "v6"]],
  ["videoLength_asc", ["v6", "v2", "v5", "v1", "v3", "v4"]],
  ["videoLength_desc", ["v4", "v3", "v1", "v5", "v2", "v6"]],
  ["numberOfMoves_desc", ["v1", "v4", "v2", "v3", "v5", "v6"]],
  ["numberOfMoves_asc", ["v6", "v2", "v3", "v5", "v1", "v4"]],
];

for (const [sortBy, expected] of sortRows) {
  test(`sort by ${sortBy}`, () => {
    assert.deepEqual(ids(admin, { sortBy }), expected);
  });
}

test("a class date sorts the same in every shape it was stored in", () => {
  const seconds = (iso: string) => Date.parse(iso) / 1000;
  const mixed = [
    { ...library[0]!, id: "string", date: "2026-02-01" },
    { ...library[0]!, id: "stamp", date: { toDate: () => new Date("2026-04-01") } },
    { ...library[0]!, id: "seconds", date: { _seconds: seconds("2026-03-01"), _nanoseconds: 0 } },
    { ...library[0]!, id: "none", date: undefined },
  ];
  assert.deepEqual(
    queryVideos(mixed, admin, { sortBy: "date_desc" }, 1, 10).videos.map(({ id }) => id),
    ["stamp", "seconds", "string", "none"],
  );
});

test("videos without a class date sort last in both directions", () => {
  const undated = [
    video("u1", "Salsa", "", 300, []),
    ...library.slice(0, 2),
    video("u2", "Salsa", undefined as any, 300, []),
  ];
  const sorted = (sortBy: string) =>
    queryVideos(undated, admin, { sortBy }, 1, 10).videos.map((v) => v.id);
  assert.deepEqual(sorted("date_desc"), ["v2", "v1", "u1", "u2"]);
  assert.deepEqual(sorted("date_asc"), ["v1", "v2", "u1", "u2"]);
});

test("total is independent of the page", () => {
  const pages = [1, 2, 3, 9].map((page) =>
    queryVideos(library, admin, { sortBy: "date_asc" }, page, 2),
  );
  assert.deepEqual(
    pages.map((p) => p.total),
    [6, 6, 6, 6],
  );
  assert.deepEqual(
    pages.map((p) => p.videos.map((v) => v.id)),
    [["v1", "v2"], ["v3", "v4"], ["v5", "v6"], []],
  );
});

test("a viewer with one class level and no event access sees only their subset", () => {
  assert.deepEqual(ids(beginner, { sortBy: "date_asc" }), ["v1", "v2", "v5", "v6"]);
});

test("facets are computed over what the viewer may see", () => {
  const { facets } = queryVideos(library, beginner, {}, 1, 10);
  assert.deepEqual(names(facets.dances), ["Kizomba:1", "Salsa:3"]);
  assert.deepEqual(names(facets.classLevels), ["Beginner:2"]);
  assert.deepEqual(names(facets.events), ["Congress:1"]);
});

test("every facet is cross-filtered by the other dimensions", () => {
  const { facets, total } = queryVideos(library, admin, { danceType: "Salsa" }, 1, 10);
  assert.equal(total, 3);
  // The dance dimension does not narrow its own facet.
  assert.deepEqual(names(facets.dances), ["Bachata:2", "Kizomba:1", "Salsa:3"]);
  assert.deepEqual(facets.moves, [
    { name: "Copa", dance: "Salsa", count: 2 },
    { name: "Cross Body Lead", dance: "Salsa", count: 1 },
  ]);
  assert.deepEqual(names(facets.classLevels), ["Beginner:1"]);
  assert.deepEqual(names(facets.events), []);
});

test("an anonymous viewer gets an empty page and empty facets", () => {
  const result = queryVideos(library, null, {}, 1, 10);
  assert.deepEqual(result.videos, []);
  assert.equal(result.total, 0);
  assert.deepEqual(result.facets, { dances: [], moves: [], classLevels: [], events: [] });
});
