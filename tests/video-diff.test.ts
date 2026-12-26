import assert from "node:assert/strict";
import test from "node:test";
import type { VideoChange } from "../shared/types.ts";
import { diffVideo } from "../server/video-diff.ts";
import type { DanceMove, DanceVideo } from "../server/firestore.ts";

const ISO = "2026-03-04T10:15:00.000Z";

const video = (overrides: Partial<DanceVideo> = {}): DanceVideo =>
  ({
    id: "v1",
    youtube_video_id: "abcdefghijk",
    dance_name: "Salsa",
    date: "2026-03-01T00:00:00.000Z",
    video_length: 600,
    number_of_moves: 0,
    class_level: "",
    event: "",
    description: "A class",
    uploaded_by: "u1",
    created_at: ISO,
    updated_at: ISO,
    moves: [],
    ...overrides,
  }) as DanceVideo;

const move = (name: string, timestamp: number): DanceMove => ({
  id: `${name}-${timestamp}`,
  name,
  timestamp,
});

const rows: [string, Partial<DanceVideo>, Partial<DanceVideo>, VideoChange[]][] = [
  ["no change", {}, {}, []],
  [
    "a renamed dance",
    {},
    { dance_name: "Bachata" },
    [{ field: "danceName", from: "Salsa", to: "Bachata" }],
  ],
  [
    "a new YouTube id",
    {},
    { youtube_video_id: "zyxwvutsrqp" },
    [{ field: "youtubeVideoId", from: "abcdefghijk", to: "zyxwvutsrqp" }],
  ],
  ["a new length", {}, { video_length: 900 }, [{ field: "videoLength", from: "600", to: "900" }]],
  [
    "a new description",
    {},
    { description: "An event" },
    [{ field: "description", from: "A class", to: "An event" }],
  ],
  ["an empty class level against undefined", { class_level: "" }, { class_level: undefined }, []],
  ["an empty class level against null", { class_level: null as any }, { class_level: "" }, []],
  ["an empty event against undefined", { event: undefined }, { event: "" }, []],
  [
    "a class level that is set",
    { class_level: "" },
    { class_level: "Beginner" },
    [{ field: "classLevel", from: "", to: "Beginner" }],
  ],
  [
    "a class level that is cleared",
    { class_level: "Beginner" },
    { class_level: "" },
    [{ field: "classLevel", from: "Beginner", to: "" }],
  ],
  [
    "a Firestore timestamp that did not move",
    { date: { seconds: Date.parse(ISO) / 1000 } as any },
    { date: ISO },
    [],
  ],
  ["the same day without its time", {}, { date: "2026-03-01" }, []],
  [
    "a new class date",
    {},
    { date: "2026-05-05T00:00:00.000Z" },
    [{ field: "date", from: "2026-03-01", to: "2026-05-05" }],
  ],
  [
    "an added Move",
    {},
    { moves: [move("Copa", 90)] },
    [{ field: "moveAdded", from: "", to: "Copa (90s)" }],
  ],
  [
    "a removed Move",
    { moves: [move("Copa", 90)] },
    {},
    [{ field: "moveRemoved", from: "Copa (90s)", to: "" }],
  ],
  [
    "a renamed Move",
    { moves: [move("Copa", 90)] },
    { moves: [move("Copa Doble", 90)] },
    [{ field: "moveRenamed", from: "Copa", to: "Copa Doble" }],
  ],
  [
    "a re-timed Move",
    { moves: [move("Copa", 90)] },
    { moves: [move("Copa", 120)] },
    [{ field: "moveRetimed", from: "Copa (90s)", to: "Copa (120s)" }],
  ],
  [
    "an untouched Move beside an added one",
    { moves: [move("Copa", 90)] },
    { moves: [move("Copa", 90), move("Enchufla", 30)] },
    [{ field: "moveAdded", from: "", to: "Enchufla (30s)" }],
  ],
];

for (const [name, before, after, expected] of rows) {
  test(`diffVideo reports ${name}`, () => {
    assert.deepEqual(diffVideo(video(before), video(after)), expected);
  });
}

test("diffVideo reports a scalar change and a Move change together", () => {
  const before = video({ moves: [move("Copa", 90)] });
  const after = video({ dance_name: "Bachata", moves: [move("Copa", 90), move("Enchufla", 30)] });
  assert.deepEqual(diffVideo(before, after), [
    { field: "danceName", from: "Salsa", to: "Bachata" },
    { field: "moveAdded", from: "", to: "Enchufla (30s)" },
  ]);
});
