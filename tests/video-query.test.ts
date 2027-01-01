import assert from "node:assert/strict";
import test from "node:test";
import type { DanceVideo } from "../server/firestore.ts";
import type { VideoSort } from "../shared/types.ts";
import { listEvents, queryVideos, type Filter } from "../server/video-query.ts";
import { canView, type Viewer } from "../server/visibility.ts";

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

const sortRows: [VideoSort, string[]][] = [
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

test("a date sorts the same in every shape it was stored in", () => {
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

test("videos without a date sort last in both directions", () => {
  const undated = [
    video("u1", "Salsa", "", 300, []),
    ...library.slice(0, 2),
    video("u2", "Salsa", undefined as any, 300, []),
  ];
  const sorted = (sortBy: VideoSort) =>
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

test("a viewer with one class level sees it, the events and the public videos", () => {
  assert.deepEqual(ids(beginner, { sortBy: "date_asc" }), ["v1", "v2", "v4", "v5", "v6"]);
});

test("facets are computed over what the viewer may see", () => {
  const { facets } = queryVideos(library, beginner, {}, 1, 10);
  assert.deepEqual(names(facets.dances), ["Bachata:1", "Kizomba:1", "Salsa:3"]);
  // v3 is of another class level, and counts nowhere.
  assert.deepEqual(names(facets.classLevels), ["Beginner:2"]);
  assert.deepEqual(names(facets.events), ["Congress:2"]);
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

test("a category and a move do not narrow their own facets", () => {
  const facets = (filter: Filter) => queryVideos(library, admin, filter, 1, 10).facets;
  const whole = facets({});
  const inClass = facets({ context: "class:Beginner" });
  assert.deepEqual(inClass.classLevels, whole.classLevels);
  assert.deepEqual(inClass.events, whole.events);
  assert.deepEqual(facets({ move: "Copa" }).moves, whole.moves);
});

test("an anonymous viewer gets an empty page and empty facets", () => {
  const result = queryVideos(library, null, {}, 1, 10);
  assert.deepEqual(result.videos, []);
  assert.equal(result.total, 0);
  assert.deepEqual(result.facets, { dances: [], moves: [], classLevels: [], events: [] });
});

test("the classes scope keeps class and public videos, and leaves the facets alone", () => {
  assert.deepEqual(ids(admin, { scope: "classes" }), ["v1", "v2", "v3", "v5", "v6"]);
  assert.deepEqual(ids(beginner, { scope: "classes" }), ["v1", "v2", "v5", "v6"]);
  const [scoped, whole] = [{ scope: "classes" } as const, {}].map((filter) =>
    queryVideos(library, admin, filter, 1, 10),
  );
  assert.equal(scoped!.total, 5);
  assert.deepEqual(scoped!.facets, whole!.facets);
});

const atEvent = (id: string, event: string, date: string, extra: Partial<DanceVideo> = {}) =>
  video(id, "Salsa", date, 60, [], { event, youtube_video_id: id.padStart(11, "x"), ...extra });

test("an event is summed up from the videos it has", () => {
  const stamp = { toDate: () => new Date("2026-04-02T00:00:00.000Z") };
  const videos = [
    atEvent("video1", "Congress", "2026-04-01", { dance_name: "Kizomba" }),
    atEvent("broken", "Congress", "", { date: stamp, youtube_video_id: "gone" }),
    atEvent("video3", "Congress", ""),
    video("class", "Tango", "2026-05-01", 60, [], { class_level: "Beginner" }),
  ];
  assert.deepEqual(listEvents(videos, beginner), [
    {
      name: "Congress",
      count: 3,
      date: "2026-04-02T00:00:00.000Z",
      // The newest video with a valid one, and the card opens that video.
      youtubeVideoId: "xxxxxvideo1",
      videoId: "video1",
      dances: ["Kizomba", "Salsa"],
    },
  ]);
  const [bare] = listEvents(
    [
      atEvent("x", "Gala", "no date", { youtube_video_id: "" }),
      atEvent("y", "Gala", "2026-01-01", { youtube_video_id: "gone" }),
    ],
    admin,
  );
  assert.deepEqual([bare!.youtubeVideoId, bare!.videoId], [undefined, "y"]);
});

test("an event opens a video that the viewer may see", () => {
  const videos = [
    atEvent("old", "Congress", "2026-01-01"),
    // An event is for everybody, so this one is too (ADR-0008).
    atEvent("new", "Congress", "2026-02-01", { class_level: "Advanced" }),
    video("class", "Salsa", "2026-03-01", 60, [], { class_level: "Advanced" }),
  ];
  for (const viewer of [admin, beginner]) {
    const [event] = listEvents(videos, viewer);
    assert.equal(event!.videoId, "new");
    assert.ok(
      canView(
        viewer,
        videos.find(({ id }) => id === event!.videoId)!,
      ),
    );
  }
});

test("events go newest first, and those without a date last, by name", () => {
  const videos = [
    atEvent("a", "Zouk night", ""),
    atEvent("b", "Spring", "2025-04-01"),
    atEvent("c", "Autumn", "2025-10-01"),
    atEvent("d", "Álbum", ""),
    // Its oldest video does not count.
    atEvent("e", "Spring", "2026-04-01"),
  ];
  assert.deepEqual(
    listEvents(videos, admin).map(({ name }) => name),
    ["Spring", "Autumn", "Álbum", "Zouk night"],
  );
});

test("an event's count is what the category filter finds, whatever the case", () => {
  const videos = [
    atEvent("a", "congress", "2026-01-01"),
    atEvent("b", "CONGRESS", "2026-02-01"),
    atEvent("c", "Congress ", "2026-03-01"),
    atEvent("d", "Còngress", "2026-04-01"),
  ];
  const events = listEvents(videos, admin);
  assert.deepEqual(names(events), ["Còngress:1", "Congress :1", "CONGRESS:2"]);
  for (const { name, count } of events) {
    const { total } = queryVideos(videos, admin, { context: `event:${name}` }, 1, 10);
    assert.equal(total, count, name);
  }
});

test("somebody who may see nothing gets no events", () => {
  for (const viewer of [null, { role: "admin", status: "pending" }]) {
    assert.deepEqual(listEvents(library, viewer), []);
  }
});
