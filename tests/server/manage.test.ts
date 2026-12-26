import assert from "node:assert/strict";
import test from "node:test";
import {
  addVideo,
  adminOf,
  auditOf,
  member,
  openLibrary,
  storedMoves,
  type Library,
  type Person,
} from "./library.ts";

const events = async (library: Library) =>
  (await auditOf(library)).map(({ kind, operands }) => [kind, operands]);
const video = async ({ db }: Library, id: string) => (await db.doc(`videos/${id}`).get()).data();
const allowed = async ({ db }: Library, { id }: Person) =>
  (await db.doc(`users/${id}`).get()).get("allowed_classes");

/** Reads the library first, so a change that forgets to clear the copy in memory shows. */
async function sample(videos: Record<string, Parameters<typeof addVideo>[2]>) {
  const library = openLibrary();
  for (const [id, fields] of Object.entries(videos)) await addVideo(library, id, fields);
  const as = await adminOf(library);
  await library.call("GET", "/api/videos", { as });
  const seen = async () => (await library.call("GET", "/api/videos/taxonomy", { as })).body;
  const send = (method: string, path: string, body?: unknown) =>
    library.call(method, `/api/manage/${path}`, { as, body });
  return { library, as, seen, send };
}

test("a dance can be renamed, merged and deleted with its videos", async () => {
  const { library, seen, send } = await sample({
    v1: { moves: [["Copa", 1]] },
    v2: {},
    v3: { dance_name: "Bachata" },
  });
  const rename = { tagType: "dance", oldName: "Salsa", newName: "Cha/Cha 100%", dance: "ignored" };
  assert.deepEqual((await send("PUT", "tags/rename", rename)).body, { affectedCount: 2 });
  const merge = { tagType: "dance", sourceName: "Bachata", targetName: "Cha/Cha 100%", dance: "" };
  assert.deepEqual((await send("POST", "tags/merge", merge)).body, { affectedCount: 1 });
  assert.deepEqual((await seen()).dances, [{ name: "Cha/Cha 100%", count: 3 }]);

  const path = `tags/dance/${encodeURIComponent("Cha/Cha 100%")}`;
  assert.deepEqual((await send("DELETE", path)).body, { affectedCount: 3 });
  assert.deepEqual((await seen()).dances, []);
  assert.deepEqual(await storedMoves(library, "v1"), []);
  assert.deepEqual((await send("DELETE", `${path}?dance=`)).body, { affectedCount: 0 });

  const videos = { tagType: "dance", affectedUnit: "videos" };
  assert.deepEqual(await events(library), [
    ["renamedTag", { ...videos, oldName: "Salsa", newName: "Cha/Cha 100%", affectedCount: 2 }],
    [
      "mergedTag",
      { ...videos, sourceName: "Bachata", targetName: "Cha/Cha 100%", affectedCount: 1 },
    ],
    ["deletedTag", { ...videos, tagName: "Cha/Cha 100%", affectedCount: 3 }],
    ["deletedTag", { ...videos, tagName: "Cha/Cha 100%", affectedCount: 0 }],
  ]);
});

test("a move changes in one dance when the dance is named", async () => {
  const moves: [string, number][] = [
    ["Básico", 1],
    ["Básico", 9],
    ["Giro à direita", 5],
  ];
  const { library, seen, send } = await sample({
    v1: { moves },
    v2: { moves, dance_name: "Bachata" },
  });
  const inSalsa = { tagType: "move", dance: "Salsa" };
  const rename = { ...inSalsa, oldName: "Básico", newName: "Passo" };
  assert.deepEqual((await send("PUT", "tags/rename", rename)).body, { affectedCount: 2 });
  assert.deepEqual(await storedMoves(library, "v1"), ["Giro à direita", "Passo", "Passo"]);
  assert.deepEqual(await storedMoves(library, "v2"), ["Básico", "Básico", "Giro à direita"]);

  const merge = { ...inSalsa, sourceName: "Giro à direita", targetName: "Passo" };
  assert.deepEqual((await send("POST", "tags/merge", merge)).body, { affectedCount: 1 });
  assert.deepEqual(await storedMoves(library, "v1"), ["Passo", "Passo", "Passo"]);

  const basico = `tags/move/${encodeURIComponent("Básico")}`;
  assert.deepEqual((await send("DELETE", `${basico}?dance=Bachata`)).body, { affectedCount: 2 });
  assert.equal((await video(library, "v2"))!.number_of_moves, 1);
  assert.deepEqual(
    (await seen()).moves.map(({ name, dance }: { name: string; dance: string }) => [name, dance]),
    [
      ["Giro à direita", "Bachata"],
      ["Passo", "Salsa"],
    ],
  );
  // An empty dance must not turn into every dance.
  assert.equal((await send("DELETE", "tags/move/Passo?dance=")).status, 400);
  assert.deepEqual((await send("DELETE", "tags/move/Passo")).body, { affectedCount: 3 });
  assert.equal((await video(library, "v1"))!.number_of_moves, 0);

  const counted = { tagType: "move", affectedUnit: "moves" };
  assert.deepEqual(await events(library), [
    [
      "renamedTag",
      { ...counted, dance: "Salsa", oldName: "Básico", newName: "Passo", affectedCount: 2 },
    ],
    [
      "mergedTag",
      {
        ...counted,
        dance: "Salsa",
        sourceName: "Giro à direita",
        targetName: "Passo",
        affectedCount: 1,
      },
    ],
    ["deletedTag", { ...counted, dance: "Bachata", tagName: "Básico", affectedCount: 2 }],
    ["deletedTag", { ...counted, tagName: "Passo", affectedCount: 3 }],
  ]);
});

test("renaming and merging a class level keep everybody's access to its videos", async () => {
  const { library, send } = await sample({
    v1: { class_level: "Beginner" },
    v2: { class_level: "Beginner", event: "Congress" },
    v3: { class_level: "Middle" },
  });
  const rui = await member(library, "Rui", { allowed_classes: ["Beginner"] });
  const ines = await member(library, "Ines", { allowed_classes: ["Middle", "Beginner"] });
  const sofia = await member(library, "Sofia", { allowed_classes: ["Advanced"] });

  const rename = { categoryType: "class", oldName: "Beginner", newName: "Start" };
  assert.deepEqual((await send("PUT", "categories/rename", rename)).body, { affectedCount: 2 });
  assert.deepEqual(await allowed(library, rui), ["Start"]);
  assert.equal((await library.call("GET", "/api/videos/v1", { as: rui })).status, 200);

  const merge = { categoryType: "class", sourceName: "Start", targetName: "Middle" };
  assert.deepEqual((await send("POST", "categories/merge", merge)).body, { affectedCount: 2 });
  assert.deepEqual(await allowed(library, rui), ["Middle"]);
  assert.deepEqual(await allowed(library, ines), ["Middle"]);
  assert.deepEqual(await allowed(library, sofia), ["Advanced"]);
  assert.equal((await library.call("GET", "/api/videos/v3", { as: rui })).status, 200);
  assert.equal((await library.call("GET", "/api/videos/v3", { as: sofia })).status, 404);

  const counted = { categoryType: "class", affectedUnit: "videos", affectedCount: 2 };
  assert.deepEqual(await events(library), [
    ["renamedCategory", { ...counted, oldName: "Beginner", newName: "Start" }],
    ["mergedCategory", { ...counted, sourceName: "Start", targetName: "Middle" }],
  ]);
});

test("an event with the name of a class level leaves access alone", async () => {
  const { library, send } = await sample({ v1: { event: "Beginner" } });
  const rui = await member(library, "Rui", { allowed_classes: ["Beginner"] });
  const rename = { categoryType: "event", oldName: "Beginner", newName: "Congress" };
  assert.deepEqual((await send("PUT", "categories/rename", rename)).body, { affectedCount: 1 });
  assert.deepEqual(await allowed(library, rui), ["Beginner"]);
  assert.equal((await video(library, "v1"))!.event, "Congress");
});

test("deleting a category asks first when videos would become public", async () => {
  const { library, send } = await sample({
    v1: { class_level: "Beginner" },
    v2: { class_level: "Beginner" },
    v3: { class_level: "Beginner", event: "Congress" },
  });
  const rui = await member(library, "Rui", { allowed_classes: ["Beginner", "Advanced"] });
  const nobody = await member(library, "Nobody");

  for (const query of ["", "?makePublic=false", "?makePublic=1"]) {
    const { status, body } = await send("DELETE", `categories/class/Beginner${query}`);
    assert.equal(status, 409);
    assert.deepEqual([body.code, body.becomesPublic], ["would_publish", 2]);
  }
  assert.equal((await video(library, "v3"))!.class_level, "Beginner");
  assert.deepEqual(await allowed(library, rui), ["Beginner", "Advanced"]);
  assert.deepEqual(await events(library), []);
  assert.equal((await library.call("GET", "/api/videos/v1", { as: nobody })).status, 404);

  const { status, body } = await send("DELETE", "categories/class/Beginner?makePublic=true");
  assert.deepEqual([status, body], [200, { affectedCount: 3 }]);
  assert.deepEqual(await allowed(library, rui), ["Advanced"]);
  assert.equal((await library.call("GET", "/api/videos/v1", { as: nobody })).status, 200);
  // Its event keeps this one from becoming public, so its link describes nothing.
  assert.equal((await library.call("GET", "/api/videos/v3", { as: nobody })).status, 200);
  assert.doesNotMatch(await (await library.request("/video/v3")).text(), /Title v3/);
  assert.match(await (await library.request("/video/v1")).text(), /Title v1/);
  assert.deepEqual(await events(library), [
    [
      "deletedCategory",
      { categoryType: "class", tagName: "Beginner", affectedCount: 3, affectedUnit: "videos" },
    ],
  ]);
});

test("a category whose videos stay restricted, or that has none, goes without asking", async () => {
  const { library, send } = await sample({ v1: { class_level: "Beginner", event: "Congress" } });
  const rui = await member(library, "Rui", { allowed_classes: ["Unused"] });
  assert.deepEqual((await send("DELETE", "categories/event/Congress")).body, { affectedCount: 1 });
  assert.deepEqual((await send("DELETE", "categories/class/Unused")).body, { affectedCount: 0 });
  assert.deepEqual(await allowed(library, rui), []);
});

test("types and names are checked", async () => {
  const { library, send } = await sample({ v1: {} });
  for (const [method, path, body] of [
    ["PUT", "tags/rename", { tagType: "class", oldName: "Salsa", newName: "B" }],
    ["PUT", "tags/rename", { tagType: "dance", oldName: "Salsa", newName: "  " }],
    ["PUT", "tags/rename", { tagType: "dance", oldName: "Salsa", newName: "x".repeat(201) }],
    ["PUT", "tags/rename", { tagType: "move", oldName: "A", newName: "B", dance: "" }],
    ["POST", "tags/merge", { tagType: "dance", sourceName: "Salsa" }],
    ["PUT", "categories/rename", { categoryType: "dance", oldName: "A", newName: "B" }],
    ["POST", "categories/merge", { categoryType: "class", targetName: "B" }],
    ["DELETE", "tags/class/Salsa", undefined],
    ["DELETE", "categories/dance/Salsa", undefined],
    ["DELETE", "tags/dance/%20", undefined],
  ] as const) {
    const answer = await send(method, path, body);
    assert.deepEqual([answer.status, answer.body.code], [400, "invalid"], `${method} ${path}`);
  }
  assert.equal((await video(library, "v1"))!.dance_name, "Salsa");
  assert.deepEqual(await events(library), []);
});

test("names stored with outer spaces can be managed, apart from the same name without them", async () => {
  const { library, send } = await sample({
    v1: { class_level: "Level 1 ", dance_name: "Salsa ", moves: [[" Copa", 1]] },
    v2: { class_level: "Level 1", moves: [["Copa", 1]] },
    v3: { class_level: " Level 2", event: "Congress" },
  });
  const rui = await member(library, "Rui", { allowed_classes: ["Level 1 ", " Level 2"] });

  const rename = { categoryType: "class", oldName: "Level 1 ", newName: "Start" };
  assert.deepEqual((await send("PUT", "categories/rename", rename)).body, { affectedCount: 1 });
  assert.equal((await video(library, "v2"))!.class_level, "Level 1");
  const path = `categories/class/${encodeURIComponent(" Level 2")}`;
  assert.deepEqual((await send("DELETE", path)).body, { affectedCount: 1 });
  assert.deepEqual(await allowed(library, rui), ["Start"]);

  const move = { tagType: "move", dance: "Salsa ", oldName: " Copa", newName: "Copa" };
  assert.deepEqual((await send("PUT", "tags/rename", move)).body, { affectedCount: 1 });
  assert.deepEqual(await storedMoves(library, "v1"), ["Copa"]);
  const merge = { tagType: "dance", sourceName: "Salsa ", targetName: "Salsa" };
  assert.deepEqual((await send("POST", "tags/merge", merge)).body, { affectedCount: 1 });
});
