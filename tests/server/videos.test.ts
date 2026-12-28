import assert from "node:assert/strict";
import test from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { addVideo, adminOf, auditOf, member, openLibrary, storedMoves } from "./library.ts";

const input = {
  youtubeVideoId: "eRsGyueVLvQ",
  danceName: "Bachata",
  date: "2026-05-01",
  videoLength: 300,
  classLevel: "Beginner",
  event: "Congress",
  description: "New",
  moves: [
    { name: "Onda", timestamp: 10 },
    { name: "Onda", timestamp: 90.5 },
    { name: "Dip", timestamp: 0 },
  ],
};
const ids = (body: { paginatedVideos: { data: { id: string }[] } }) =>
  body.paginatedVideos.data.map(({ id }) => id);

async function sample() {
  const library = openLibrary();
  await addVideo(library, "open", { date: "2026-01-01", moves: [["Copa", 5]] });
  await addVideo(library, "beginner", { class_level: "Beginner", date: "2026-02-01" });
  await addVideo(library, "advanced", { class_level: "Advanced", date: "2026-03-01" });
  await addVideo(library, "congress", { event: "Congress", date: "2026-04-01" });
  await addVideo(library, "both", {
    class_level: "Advanced",
    event: "Congress",
    dance_name: "Bachata",
    date: "2026-05-01",
    moves: [["Onda", 7]],
  });
  return library;
}

test("each person sees the public and event videos and their class levels, everywhere", async () => {
  const library = await sample();
  const people = [
    [await member(library, "None"), ["both", "congress", "open"]],
    [
      await member(library, "Rui", { allowed_classes: ["Beginner"] }),
      ["both", "congress", "beginner", "open"],
    ],
    [
      await member(library, "Ines", { allowed_classes: ["Advanced"] }),
      ["both", "congress", "advanced", "open"],
    ],
    // As stored before access existed.
    [await member(library, "Old", { allowed_classes: null! }), ["both", "congress", "open"]],
    [await adminOf(library), ["both", "congress", "advanced", "beginner", "open"]],
  ] as const;

  for (const [as, expected] of people) {
    const { body } = await library.call("GET", "/api/videos", { as });
    assert.deepEqual(ids(body), expected, as.name);
    assert.equal(body.paginatedVideos.total, expected.length);
    const { body: taxonomy } = await library.call("GET", "/api/videos/taxonomy", { as });
    assert.deepEqual(taxonomy, body.filterOptions);
    const sees = (id: string) => (expected as readonly string[]).includes(id);
    assert.equal(JSON.stringify(taxonomy).includes("Onda"), sees("both"), as.name);
    const advanced = 1 + Number(sees("advanced"));
    assert.deepEqual(
      taxonomy.classLevels,
      [
        { name: "Advanced", count: advanced },
        ...(sees("beginner") ? [{ name: "Beginner", count: 1 }] : []),
      ],
      as.name,
    );
    const congress = {
      name: "Congress",
      count: 2,
      date: "2026-05-01",
      youtubeVideoId: "aqz-KE-bpKQ",
      videoId: "both",
      dances: ["Bachata", "Salsa"],
    };
    const { body: cards } = await library.call("GET", "/api/events", { as });
    assert.deepEqual(cards, { events: [congress] }, as.name);

    for (const id of ["open", "beginner", "advanced", "congress", "both"]) {
      const answer = await library.call("GET", `/api/videos/${id}`, { as });
      if (sees(id)) assert.equal(answer.body.id, id);
      else assert.equal(answer.status, 404);
    }
  }
});

test("a restricted video answers exactly like a missing one", async () => {
  const library = await sample();
  const as = await member(library, "Rui");
  const [restricted, missing] = [
    await library.call("GET", "/api/videos/advanced", { as }),
    await library.call("GET", "/api/videos/nope", { as }),
  ];
  assert.equal(restricted.status, 404);
  assert.equal(restricted.text, missing.text);
  assert.deepEqual([...restricted.headers], [...missing.headers]);
});

test("the library filters, sorts and pages, and refuses a query it does not know", async () => {
  const library = await sample();
  const as = await adminOf(library);
  const get = (query: string) => library.call("GET", `/api/videos?${query}`, { as });

  assert.deepEqual(ids((await get("danceType=bachata")).body), ["both"]);
  assert.deepEqual(ids((await get("generalSearch=copa")).body), ["open"]);
  assert.deepEqual(ids((await get("move=ONDA")).body), ["both"]);
  assert.deepEqual(ids((await get("context=class:Advanced")).body), ["both", "advanced"]);
  assert.deepEqual(ids((await get("context=event:congress&sortBy=date_asc")).body), [
    "congress",
    "both",
  ]);
  const classes = (await get("scope=classes")).body;
  assert.deepEqual(ids(classes), ["both", "advanced", "beginner", "open"]);
  assert.deepEqual(classes.filterOptions, (await get("")).body.filterOptions);
  assert.deepEqual(ids((await get("page=2&perPage=2")).body), ["advanced", "beginner"]);
  const past = (await get("page=9")).body.paginatedVideos;
  assert.deepEqual(past, { data: [], total: 5 });
  // Empty means left out, and names nobody asked about are ignored.
  const blank = "generalSearch=&danceType=&move=&context=&scope=&sortBy=&page=&perPage=&other=1";
  assert.equal(ids((await get(blank)).body).length, 5);

  for (const query of [
    "sortBy=title",
    "scope=events",
    "context=Advanced",
    "context=class:",
    "page=0",
    "page=1.5",
    "perPage=no",
  ]) {
    const { status, body } = await get(query);
    assert.deepEqual([status, body.code], [400, "invalid"], query);
  }
});

test("a page holds 20 videos, and never more than 100", async () => {
  const library = openLibrary();
  await Promise.all(Array.from({ length: 105 }, (_, i) => addVideo(library, `v${i}`)));
  const as = await adminOf(library);
  const size = async (query: string) =>
    ids((await library.call("GET", `/api/videos${query}`, { as })).body).length;
  assert.equal(await size(""), 20);
  assert.equal(await size("?perPage=101"), 100);
});

test("videos from every version can be read, sorted and edited", async () => {
  const library = openLibrary();
  const day = (iso: string) => new Date(iso);
  await addVideo(library, "text", { date: "2026-02-01T00:00:00.000Z" });
  await addVideo(library, "stamp", { date: Timestamp.fromDate(day("2026-04-01")) });
  await addVideo(library, "seconds", {
    date: { _seconds: day("2026-03-01").getTime() / 1000, _nanoseconds: 0 },
    created_at: { _seconds: day("2026-03-02").getTime() / 1000, _nanoseconds: 0 },
  });
  // Without a date, a title, categories, a description or a move count.
  await library.db.doc("videos/bare").set({
    youtube_video_id: "aqz-KE-bpKQ",
    dance_name: "Salsa",
    video_length: 0,
    uploaded_by: "someone",
    created_at: "2024-01-01T00:00:00.000Z",
    updated_at: "2024-01-01T00:00:00.000Z",
  });
  const as = await adminOf(library);

  const { body } = await library.call("GET", "/api/videos", { as });
  assert.deepEqual(ids(body), ["stamp", "seconds", "text", "bare"]);
  assert.deepEqual(
    body.paginatedVideos.data.map(({ date }: { date?: string }) => date),
    ["2026-04-01T00:00:00.000Z", "2026-03-01T00:00:00.000Z", "2026-02-01T00:00:00.000Z", undefined],
  );
  const bare = (await library.call("GET", "/api/videos/bare", { as })).body;
  assert.deepEqual([bare.id, bare.title, bare.moves], ["bare", undefined, []]);
  const asc = await library.call("GET", "/api/videos?sortBy=date_asc", { as });
  assert.deepEqual(ids(asc.body), ["text", "seconds", "stamp", "bare"]);

  // The same day in the new form is not a change, a missing title is filled in, and 0 seconds may stay.
  const edit = (id: string, date: string) =>
    library.call("PUT", `/api/videos/${id}`, {
      as,
      body: { youtubeVideoId: "aqz-KE-bpKQ", danceName: "Salsa", date, videoLength: 0, moves: [] },
    });
  await library.db.doc("videos/stamp").update({ video_length: 0 });
  assert.equal((await edit("stamp", "2026-04-01")).body.updatedVideo.date, "2026-04-01");
  assert.equal((await edit("bare", "2026-01-01")).body.updatedVideo.title, "Title of aqz-KE-bpKQ");
  assert.deepEqual(
    (await auditOf(library)).map(({ operands }) => operands.changes),
    [[], [{ field: "date", from: "", to: "2026-01-01" }]],
  );
});

test("a new video is stored whole, shown at once, and only new names are recorded", async () => {
  const library = await sample();
  const as = await adminOf(library);
  await library.call("GET", "/api/videos", { as });

  const { status, body } = await library.call("POST", "/api/videos", {
    as,
    body: { ...input, moves: input.moves.map((m) => ({ ...m, id: "x" })) },
  });
  assert.equal(status, 200);
  const { id, createdAt, updatedAt, moves, ...video } = body.newVideo;
  assert.deepEqual(video, {
    youtubeVideoId: "eRsGyueVLvQ",
    title: "Title of eRsGyueVLvQ",
    danceName: "Bachata",
    date: "2026-05-01",
    videoLength: 300,
    numberOfMoves: 3,
    classLevel: "Beginner",
    event: "Congress",
    description: "New",
    uploadedBy: as.id,
  });
  assert.equal(createdAt, updatedAt);
  assert.equal(new Set(moves.map((move: { id: string }) => move.id)).size, 3);
  assert.ok(moves.every((move: { id: string }) => move.id !== "x"));

  const read = (await library.call("GET", `/api/videos/${id}`, { as })).body;
  const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
  assert.deepEqual(read.moves.sort(byId), moves.sort(byId));
  assert.equal(read.createdAt, createdAt);
  const doc = (await library.db.doc(`videos/${id}`).get()).data()!;
  assert.deepEqual([doc.id, doc.number_of_moves], [id, 3]);
  assert.ok(doc.created_at instanceof Timestamp);

  assert.deepEqual(
    (await auditOf(library)).map(({ kind, operands }) => [kind, operands]),
    [
      ["addedTag", { tagType: "move", name: "Dip" }],
      ["uploadedVideo", { danceName: "Bachata" }],
    ],
  );
  await library.call("POST", "/api/videos", {
    as,
    body: { ...input, danceName: "Samba", classLevel: "New", event: "Party", moves: [] },
  });
  assert.deepEqual(
    (await auditOf(library)).slice(2).map(({ kind, operands }) => [kind, operands]),
    [
      ["addedTag", { tagType: "dance", name: "Samba" }],
      ["addedCategory", { categoryType: "class", name: "New" }],
      ["addedCategory", { categoryType: "event", name: "Party" }],
      ["uploadedVideo", { danceName: "Samba" }],
    ],
  );
});

test("a video that is not whole is refused, and nothing is stored", async () => {
  const library = openLibrary();
  await addVideo(library, "v1");
  const as = await adminOf(library);
  const move = { name: "Onda", timestamp: 1 };
  const bad: object[] = [
    { youtubeVideoId: "short" },
    { youtubeVideoId: 'aqz"KE-bpKQ' },
    { danceName: "  " },
    { danceName: "x".repeat(201) },
    { date: "" },
    { date: "2026-02-30" },
    { date: "yesterday" },
    { videoLength: -1 },
    { videoLength: "300" },
    { classLevel: "x".repeat(201) },
    { description: "x".repeat(10_001) },
    { moves: undefined },
    { moves: [{ ...move, name: "" }] },
    { moves: [{ ...move, timestamp: -1 }] },
    { moves: [{ name: "Onda" }] },
    { moves: Array.from({ length: 501 }, () => move) },
  ];
  for (const fields of bad) {
    const body = { ...input, ...fields };
    for (const [method, path] of [
      ["POST", "/api/videos"],
      ["PUT", "/api/videos/v1"],
    ] as const) {
      const answer = await library.call(method, path, { as, body });
      const what = `${method} ${JSON.stringify(fields).slice(0, 80)}`;
      assert.deepEqual([answer.status, answer.body.code], [400, "invalid"], what);
    }
  }
  // Only an old video may have no length.
  const noLength = { ...input, videoLength: 0 };
  assert.equal((await library.call("POST", "/api/videos", { as, body: noLength })).status, 400);
  assert.equal((await library.db.collection("videos").get()).size, 1);
  assert.equal((await library.db.doc("videos/v1").get()).get("dance_name"), "Salsa");
  assert.deepEqual(await auditOf(library), []);
});

test("an update replaces every field and all moves, up to 500 of them", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", {
    class_level: "Advanced",
    description: "Old",
    moves: [
      ["Copa", 5],
      ["Dip", 50],
    ],
  });
  const as = await adminOf(library);
  const { classLevel: _, description: __, ...rest } = input;
  // As a page still open from 0.8.1 sends it.
  const body = { ...rest, date: "2026-05-01T00:00:00.000Z" };
  const { status, body: answer } = await library.call("PUT", "/api/videos/v1", { as, body });
  assert.equal(status, 200);
  const { updatedVideo } = answer;
  assert.equal(updatedVideo.classLevel, undefined);
  assert.equal(updatedVideo.description, "");
  assert.equal(updatedVideo.title, "Title of eRsGyueVLvQ");
  assert.equal(updatedVideo.uploadedBy, "someone");
  assert.equal(updatedVideo.createdAt, "2026-01-02T00:00:00.000Z");
  assert.ok(updatedVideo.updatedAt > updatedVideo.createdAt);
  assert.deepEqual(await storedMoves(library, "v1"), ["Dip", "Onda", "Onda"]);
  const stored = (await library.db.doc("videos/v1").get()).data()!;
  assert.deepEqual([stored.class_level, stored.number_of_moves], ["", 3]);
  const [event] = await auditOf(library);
  assert.deepEqual([event!.kind, event!.operands.danceName], ["updatedVideo", "Bachata"]);
  assert.ok(event!.operands.changes.some((c: { field: string }) => c.field === "moveRetimed"));

  for (const name of ["A", "B"]) {
    const moves = Array.from({ length: 500 }, (_, timestamp) => ({ name, timestamp }));
    const full = await library.call("PUT", "/api/videos/v1", { as, body: { ...input, moves } });
    assert.equal(full.status, 200);
  }
  assert.deepEqual([...new Set(await storedMoves(library, "v1"))], ["B"]);
  assert.equal((await storedMoves(library, "v1")).length, 500);
});

test("the title is asked for again only when the video changed or has none", async () => {
  const asked: string[] = [];
  const library = openLibrary({ readTitle: async (id) => (asked.push(id), "") });
  await addVideo(library, "v1");
  const as = await adminOf(library);
  const put = (youtubeVideoId: string) =>
    library.call("PUT", "/api/videos/v1", { as, body: { ...input, youtubeVideoId } });
  assert.equal((await put("aqz-KE-bpKQ")).body.updatedVideo.title, "Title v1");
  assert.deepEqual(asked, []);
  // YouTube gave none, and the old one belongs to another video.
  assert.equal((await put("eRsGyueVLvQ")).body.updatedVideo.title, undefined);
  assert.deepEqual(asked, ["eRsGyueVLvQ"]);
});

test("two updates at the same moment leave the moves of one of them", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { moves: [["Copa", 5]] });
  const as = await adminOf(library);
  const answers = await Promise.all(
    ["A", "B"].map((name) =>
      library.call("PUT", "/api/videos/v1", {
        as,
        body: { ...input, moves: [1, 2, 3].map((timestamp) => ({ name, timestamp })) },
      }),
    ),
  );
  assert.deepEqual(
    answers.map(({ status }) => status),
    [200, 200],
  );
  const moves = await storedMoves(library, "v1");
  assert.equal(moves.length, 3);
  assert.equal(new Set(moves).size, 1);
});

test("an edit that started from an older version changes nothing", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { moves: [["Copa", 5]] });
  const as = await adminOf(library);
  const put = (updatedAt: string, danceName: string) =>
    library.call("PUT", "/api/videos/v1", { as, body: { ...input, danceName, updatedAt } });

  const { updatedAt } = (await library.call("GET", "/api/videos/v1", { as })).body;
  const first = await put(updatedAt, "First");
  assert.equal(first.status, 200);
  const late = await put(updatedAt, "Late");
  assert.deepEqual([late.status, late.body.code], [409, "changed"]);
  assert.equal((await library.db.doc("videos/v1").get()).get("dance_name"), "First");
  assert.deepEqual(await storedMoves(library, "v1"), ["Dip", "Onda", "Onda"]);
  assert.equal((await auditOf(library)).length, 1);

  // A rename of a move touches the video too, and the edit would bring the old name back.
  const rename = { tagType: "move", oldName: "Onda", newName: "Wave", dance: "First" };
  await library.call("PUT", "/api/manage/tags/rename", { as, body: rename });
  assert.equal((await put(first.body.updatedVideo.updatedAt, "Late")).status, 409);
});

test("two edits of one version at the same moment save one of them", async () => {
  const library = openLibrary();
  await addVideo(library, "v1");
  const as = await adminOf(library);
  const { updatedAt } = (await library.call("GET", "/api/videos/v1", { as })).body;
  const answers = await Promise.all(
    ["A", "B"].map((danceName) =>
      library.call("PUT", "/api/videos/v1", { as, body: { ...input, danceName, updatedAt } }),
    ),
  );
  assert.deepEqual(answers.map(({ status }) => status).sort(), [200, 409]);
});

test("a video stored without an update time can still be edited", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { updated_at: null });
  const as = await adminOf(library);
  const { updatedAt } = (await library.call("GET", "/api/videos/v1", { as })).body;
  const answer = await library.call("PUT", "/api/videos/v1", { as, body: { ...input, updatedAt } });
  assert.equal(answer.status, 200);
});

test("a delete takes the moves too, and an unknown video is 404", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { moves: [["Copa", 5]] });
  const as = await adminOf(library);
  const gone = await library.call("DELETE", "/api/videos/v1", { as });
  assert.deepEqual([gone.status, gone.body], [200, { success: true }]);
  assert.deepEqual(await storedMoves(library, "v1"), []);
  assert.equal((await library.call("GET", "/api/videos/v1", { as })).status, 404);
  for (const id of ["v1", "a%2Fb", "__x__"]) {
    for (const [method, body] of [["DELETE"], ["PUT", input]] as const) {
      const answer = await library.call(method, `/api/videos/${id}`, { as, body });
      assert.deepEqual([answer.status, answer.body.code], [404, "not_found"]);
    }
  }
  assert.deepEqual(
    (await auditOf(library)).map(({ kind, operands }) => [kind, operands]),
    [["deletedVideo", { danceName: "Salsa" }]],
  );
});

test("a class level with outer spaces survives an edit, and so does the access to it", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { class_level: "Level 1 " });
  const as = await adminOf(library);
  const rui = await member(library, "Rui", { allowed_classes: ["Level 1 "] });
  const { body: read } = await library.call("GET", "/api/videos/v1", { as });
  assert.equal(read.classLevel, "Level 1 ");

  const body = { ...input, danceName: " Salsa", classLevel: read.classLevel, event: "  " };
  const { updatedVideo } = (await library.call("PUT", "/api/videos/v1", { as, body })).body;
  assert.deepEqual([updatedVideo.danceName, updatedVideo.classLevel], [" Salsa", "Level 1 "]);
  // Blank means none.
  assert.equal((await library.db.doc("videos/v1").get()).get("event"), "");
  assert.equal((await library.call("GET", "/api/videos/v1", { as: rui })).status, 200);

  const access = { allowedClasses: ["Level 1 "] };
  await library.call("PUT", `/api/users/${rui.id}/access`, { as, body: access });
  assert.equal((await library.call("GET", "/api/videos/v1", { as: rui })).status, 200);
});
