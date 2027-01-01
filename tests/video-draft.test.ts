import test from "node:test";
import assert from "node:assert/strict";
import {
  ADD_NEW_TAG_VALUE,
  draftAudience,
  draftFromVideo,
  emptyDraft,
  formatTimestamp,
  getYoutubeVideoId,
  isDraftChanged,
  missingInDraft,
  missingForUpload,
  moveProblem,
  movesForDance,
  parseTimestamp,
  storedName,
  uploadLength,
  videoFromDraft,
  type DraftMove,
  type VideoDraft,
} from "../src/lib/video-draft.ts";
import type { Facets, Video } from "../shared/types.ts";
import { isYoutubeVideoId } from "../shared/youtube-id.ts";

const draft = (overrides: Partial<VideoDraft> = {}): VideoDraft => ({
  selectedDanceType: "Salsa",
  danceName: "Salsa",
  date: "2026-01-01",
  description: "",
  selectedClassLevel: "",
  newClassLevel: "",
  selectedEvent: "",
  newEvent: "",
  moves: [],
  ...overrides,
});

test("a timestamp survives the round trip through display", () => {
  for (const seconds of [0, 330, 3599, 3600, 3723]) {
    assert.equal(parseTimestamp(formatTimestamp(seconds)), seconds);
  }
});

test("timestamps show hours only from one hour", () => {
  const rows: [number, string][] = [
    [0, "00:00"],
    [330, "05:30"],
    [3599, "59:59"],
    [3600, "01:00:00"],
    [3723, "01:02:03"],
  ];
  for (const [seconds, expected] of rows) {
    assert.equal(formatTimestamp(seconds), expected);
  }
});

test("the parser accepts hours, minutes and bare seconds", () => {
  const rows: [string, number][] = [
    ["05:30", 330],
    ["1:02:03", 3723],
    ["90", 90],
    ["nonsense", 0],
  ];
  for (const [text, expected] of rows) {
    assert.equal(parseTimestamp(text), expected);
  }
});

test("the youtube id is read from every link form the app accepts", () => {
  const rows: [string, string | null][] = [
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?list=PL123&v=dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtu.be/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/embed/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/v/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/u/w/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"],
    ["https://youtube.com/shorts/dQw4w9WgXcQ?feature=share", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/live/dQw4w9WgXcQ?si=abc", "dQw4w9WgXcQ"],
    ["https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30s", "dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?v=a-b_c-d_e-f", "a-b_c-d_e-f"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQtoolong", null],
    ["https://www.youtube.com/watch?v=short", null],
    ["https://www.youtube.com/@school", null],
    ["dQw4w9WgXcQ", null],
  ];
  for (const [url, expected] of rows) {
    assert.equal(getYoutubeVideoId(url), expected);
  }
});

test("a new class level left blank saves no class level", () => {
  const video = videoFromDraft(
    draft({ selectedClassLevel: ADD_NEW_TAG_VALUE, newClassLevel: " " }),
  );
  assert.equal(video.classLevel, undefined);
  assert.equal(video.event, undefined);
});

test("a class draft saves the chosen level", () => {
  const video = videoFromDraft(draft({ selectedClassLevel: "Beginner" }));
  assert.equal(video.classLevel, "Beginner");
  assert.equal(video.event, undefined);
});

test("an event draft saves the new event name without the surrounding spaces", () => {
  const video = videoFromDraft(
    draft({ selectedEvent: ADD_NEW_TAG_VALUE, newEvent: "  Summer Congress  " }),
  );
  assert.equal(video.event, "Summer Congress");
  assert.equal(video.classLevel, undefined);
});

test("a draft with no category saves neither", () => {
  const video = videoFromDraft(draft());
  assert.equal(video.classLevel, undefined);
  assert.equal(video.event, undefined);
});

test("moves are named, timed and sorted, and the unnamed ones are dropped", () => {
  const video = videoFromDraft(
    draft({
      moves: [
        { id: "a", selectedMove: "Copa", newMoveName: "", timestamp: "01:02:03" },
        { id: "b", selectedMove: "", newMoveName: "", timestamp: "00:10" },
        {
          id: "c",
          selectedMove: ADD_NEW_TAG_VALUE,
          newMoveName: " Dile Que No ",
          timestamp: "05:30",
        },
      ],
    }),
  );
  assert.deepEqual(video.moves, [
    { name: "Dile Que No", timestamp: 330 },
    { name: "Copa", timestamp: 3723 },
  ]);
});

test("a draft from a video keeps the move ids and the category it has", () => {
  const video: Video = {
    id: "v1",
    youtubeVideoId: "dQw4w9WgXcQ",
    danceName: "Salsa",
    date: "2026-01-01T00:00:00.000Z",
    videoLength: 3723,
    numberOfMoves: 2,
    moves: [
      { id: "m2", name: "Copa", timestamp: 3723 },
      { id: "m1", name: "Dile Que No", timestamp: 330 },
    ],
    event: "Summer Congress",
    uploadedBy: "Ana",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
  const result = draftFromVideo(video);
  assert.equal(result.selectedEvent, "Summer Congress");
  assert.equal(result.date, "2026-01-01");
  assert.deepEqual(
    result.moves.map((move) => [move.id, move.timestamp]),
    [
      ["m1", "05:30"],
      ["m2", "01:02:03"],
    ],
  );
});

test("a draft round trips a video back to the same category and moves", () => {
  const original: Video = {
    id: "v1",
    youtubeVideoId: "dQw4w9WgXcQ",
    danceName: "Salsa",
    date: "2026-01-01T00:00:00.000Z",
    videoLength: 600,
    numberOfMoves: 1,
    moves: [{ id: "m1", name: "Copa", timestamp: 330 }],
    classLevel: "Beginner",
    description: "A class",
    uploadedBy: "Ana",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
  const result = videoFromDraft(draftFromVideo(original));
  assert.equal(result.danceName, "Salsa");
  assert.equal(result.classLevel, "Beginner");
  assert.equal(result.event, undefined);
  assert.equal(result.description, "A class");
  assert.equal(result.date, "2026-01-01");
  assert.deepEqual(result.moves, [{ name: "Copa", timestamp: 330 }]);
});

test("a video with a class level and an event keeps both through an edit", () => {
  const original: Video = {
    id: "v1",
    youtubeVideoId: "dQw4w9WgXcQ",
    danceName: "Salsa",
    videoLength: 600,
    numberOfMoves: 0,
    moves: [],
    classLevel: "Beginner",
    event: "Summer Congress",
    uploadedBy: "Ana",
    createdAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
  };
  const result = videoFromDraft(draftFromVideo(original));
  assert.equal(result.classLevel, "Beginner");
  assert.equal(result.event, "Summer Congress");
});

test("a name picked from a list is saved as it is stored, and only a new one is trimmed", () => {
  const picked = videoFromDraft(
    draft({
      selectedDanceType: " Salsa",
      selectedClassLevel: "Beginner ",
      selectedEvent: " Congress ",
      moves: [
        { id: "a", selectedMove: "Copa ", newMoveName: "", timestamp: "10" },
        { id: "b", selectedMove: ADD_NEW_TAG_VALUE, newMoveName: " Dip ", timestamp: "20" },
      ],
    }),
  );
  assert.equal(picked.danceName, " Salsa");
  assert.equal(picked.classLevel, "Beginner ");
  assert.equal(picked.event, " Congress ");
  assert.deepEqual(
    picked.moves.map(({ name }) => name),
    ["Copa ", "Dip"],
  );
});

const ID = "dQw4w9WgXcQ";
const move = (overrides: Partial<DraftMove> = {}): DraftMove => ({
  id: "m",
  selectedMove: "Copa",
  newMoveName: "",
  timestamp: "01:30",
  ...overrides,
});
const missing = (overrides: Partial<Parameters<typeof missingForUpload>[0]> = {}) =>
  missingForUpload({
    draft: draft({ moves: [move()] }),
    youtubeVideoId: ID,
    durationLoading: false,
    videoLength: 600,
    ...overrides,
  });

test("a complete upload is missing nothing", () => {
  assert.deepEqual(missing(), []);
});

test("each missing field is reported in its own case", () => {
  const rows: [Partial<Parameters<typeof missingForUpload>[0]>, string[]][] = [
    [{ youtubeVideoId: null, videoLength: 0 }, ["youtubeLink"]],
    [{ durationLoading: true, videoLength: 0 }, ["durationLoading"]],
    [{ videoLength: 0 }, ["duration"]],
    [{ draft: draft({ selectedDanceType: "", danceName: "" }) }, ["dance"]],
    [{ draft: draft({ selectedDanceType: ADD_NEW_TAG_VALUE, danceName: "  " }) }, ["dance"]],
    [{ draft: draft({ date: "" }) }, ["date"]],
    [{ draft: draft({ selectedClassLevel: ADD_NEW_TAG_VALUE }) }, ["classLevel"]],
    [{ draft: draft({ selectedEvent: ADD_NEW_TAG_VALUE, newEvent: " " }) }, ["event"]],
    [{ draft: draft({ moves: [move({ selectedMove: ADD_NEW_TAG_VALUE })] }) }, ["moveName"]],
    [{ draft: draft({ moves: [move({ timestamp: "" })] }) }, ["moveTime"]],
    [{ draft: draft({ moves: [move({ timestamp: "soon" })] }) }, ["moveTime"]],
  ];
  for (const [overrides, expected] of rows) {
    assert.deepEqual(missing(overrides), expected);
  }
});

test("the missing fields come in form order", () => {
  assert.deepEqual(
    missing({
      youtubeVideoId: null,
      draft: draft({
        date: "",
        selectedClassLevel: ADD_NEW_TAG_VALUE,
        moves: [move({ timestamp: "x" })],
      }),
    }),
    ["youtubeLink", "date", "classLevel", "moveTime"],
  );
});

test("an edit is held back by its own fields only, in form order", () => {
  assert.deepEqual(missingInDraft(draft({ moves: [move()] })), []);
  assert.deepEqual(
    missingInDraft(
      draft({ selectedEvent: ADD_NEW_TAG_VALUE, moves: [move({ timestamp: "1:2:3:4" })] }),
    ),
    ["event", "moveTime"],
  );
});

test("a row needs a name, unless the form made it and nobody touched it", () => {
  const unnamed = (id: string, timestamp: string) =>
    moveProblem(move({ id, selectedMove: "", timestamp }));
  for (const timestamp of ["00:00", "", " "]) {
    assert.equal(unnamed("new-1", timestamp), null, timestamp);
    assert.equal(unnamed("m", timestamp), "moveName", timestamp);
  }
  for (const timestamp of ["01:23", "7", "garbage"]) {
    assert.equal(unnamed("new-1", timestamp), "moveName", timestamp);
  }
  const marked = draft({ moves: [move(), move({ selectedMove: "", timestamp: "02:10" })] });
  assert.deepEqual(missing({ draft: marked }), ["moveName"]);
  // There is nothing to choose from before the dance.
  const early = draft({ ...marked, selectedDanceType: "", danceName: "" });
  assert.deepEqual(missing({ draft: early }), ["dance"]);
});

test("another dance keeps every move with its time and takes its name away", () => {
  const own = [move({ id: "a", timestamp: "00:00" }), move({ id: "b", selectedMove: "Dip" })];
  const typed = move({ id: "new-1", selectedMove: ADD_NEW_TAG_VALUE, newMoveName: "Giro" });
  assert.deepEqual(movesForDance([...own, typed], []), [
    move({ id: "a", selectedMove: "", timestamp: "00:00" }),
    move({ id: "b", selectedMove: "" }),
    move({ id: "new-1", selectedMove: "" }),
  ]);
  assert.deepEqual(movesForDance([], own), []);
});

test("back at the video's own dance, its moves have their names again", () => {
  const own = [move({ id: "a" }), move({ id: "b", selectedMove: "Dip" }), move({ id: "gone" })];
  const now = [
    move({ id: "a", selectedMove: "", timestamp: "02:10" }),
    move({ id: "b", selectedMove: ADD_NEW_TAG_VALUE, newMoveName: "Mergulho" }),
    move({ id: "new-1", selectedMove: "Onda" }),
  ];
  assert.deepEqual(movesForDance(now, own), [
    move({ id: "a", timestamp: "02:10" }),
    move({ id: "b", selectedMove: "Dip" }),
    move({ id: "new-1", selectedMove: "" }),
  ]);
  for (const moves of [own, []]) {
    const initial = draft({ moves });
    const back = { ...initial, moves: movesForDance(movesForDance(moves, []), moves) };
    assert.equal(isDraftChanged(back, initial), false);
  }
});

test("a typed name takes the spelling in use, an exact one first", () => {
  const rows: [string, string[], string][] = [
    ["salsa", ["Bachata", "Salsa"], "Salsa"],
    [" salsa ", ["Salsa", "SALSA"], "Salsa"],
    ["salsa", ["Salsa", "salsa"], "salsa"],
    ["salsa", [" Salsa "], " Salsa "],
    ["Iniciacao", ["Iniciação"], "Iniciacao"],
    [" Forró ", ["Salsa"], "Forró"],
    [" Forró ", [], "Forró"],
  ];
  for (const [typed, names, expected] of rows) {
    assert.equal(storedName(typed, names), expected, typed);
  }
});

test("a draft is saved with the names in use, and a move only with those of its dance", () => {
  const named = (name: string) => ({ name, count: 1 });
  const taxonomy: Facets = {
    dances: [named("Bachata"), named("Salsa"), named("salsa")],
    moves: [
      { ...named("COPA"), dance: "Bachata" },
      { ...named("Copa"), dance: "Salsa" },
      { ...named("Onda"), dance: "Bachata" },
    ],
    classLevels: [named("Iniciação")],
    events: [named("Congresso")],
  };
  const typed = draft({
    selectedDanceType: ADD_NEW_TAG_VALUE,
    danceName: "SALSA",
    selectedClassLevel: ADD_NEW_TAG_VALUE,
    newClassLevel: "iniciação",
    selectedEvent: ADD_NEW_TAG_VALUE,
    newEvent: "congresso ",
    moves: [
      move({ selectedMove: ADD_NEW_TAG_VALUE, newMoveName: "copa", timestamp: "1" }),
      move({ selectedMove: ADD_NEW_TAG_VALUE, newMoveName: "onda", timestamp: "2" }),
    ],
  });
  const names = (video: ReturnType<typeof videoFromDraft>) => [
    video.danceName,
    video.classLevel,
    video.event,
    ...video.moves.map(({ name }) => name),
  ];
  assert.deepEqual(names(videoFromDraft(typed, taxonomy)), [
    "Salsa",
    "Iniciação",
    "Congresso",
    "Copa",
    "onda",
  ]);
  assert.deepEqual(names(videoFromDraft(typed)), [
    "SALSA",
    "iniciação",
    "congresso",
    "copa",
    "onda",
  ]);
  const picked = draft({ selectedDanceType: "salsa", danceName: "salsa" });
  assert.equal(videoFromDraft(picked, taxonomy).danceName, "salsa");
});

test("the upload length prefers the reported one and accepts only a valid typed timestamp", () => {
  assert.equal(uploadLength(0, "1:30"), 90);
  assert.equal(uploadLength(0, "0:00"), 0);
  assert.equal(uploadLength(0, "1.5"), 0);
  assert.equal(uploadLength(0, " 90"), 0);
  assert.equal(uploadLength(600, "1:30"), 600);
});

test("a draft counts as changed only when a field differs from where it started", () => {
  const initial = emptyDraft();
  assert.equal(isDraftChanged(emptyDraft(), initial), false);
  assert.equal(isDraftChanged({ ...initial, description: "x" }, initial), true);
  assert.equal(isDraftChanged({ ...initial, description: "" }, initial), false);
  assert.equal(isDraftChanged({ ...initial, moves: [move()] }, initial), true);
});

test("the audience line follows the event before the class level", () => {
  assert.equal(draftAudience(draft()), "everyone");
  assert.equal(draftAudience(draft({ selectedClassLevel: "Beginner" })), "class");
  assert.equal(draftAudience(draft({ selectedEvent: "Congress" })), "event");
  assert.equal(
    draftAudience(draft({ selectedClassLevel: "Beginner", selectedEvent: "Congress" })),
    "event",
  );
  // Named only once the new name is typed.
  assert.equal(draftAudience(draft({ selectedClassLevel: ADD_NEW_TAG_VALUE })), "everyone");
});

test("a stored youtube id is told from what is not one", () => {
  assert.equal(isYoutubeVideoId("dQw4w9WgXcQ"), true);
  assert.equal(isYoutubeVideoId(""), false);
  assert.equal(isYoutubeVideoId("not a video"), false);
});
