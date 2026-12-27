import assert from "node:assert/strict";
import test from "node:test";
import type { Firestore } from "firebase-admin/firestore";
import { addVideo, adminOf, auditOf, member, openLibrary, type Library } from "./library.ts";
import type { Person } from "./library.ts";

const DAY = 86_400_000;
/** A library whose statistics have a clock of their own. */
function openOn(day: string, options: Parameters<typeof openLibrary>[0] = {}) {
  let time = Date.parse(`${day}T12:00:00Z`);
  const library = openLibrary({ ...options, now: () => time });
  return { library, nextDay: () => void (time += DAY) };
}
const view = (library: Library, as: Person, videoId: string) =>
  library.call("POST", "/api/videos/view", { as, body: { videoId } });
const visit = (library: Library, as: Person) => library.call("GET", "/api/events", { as });

async function days({ db }: Library) {
  const { docs } = await db.collection("daily_stats").get();
  return Object.fromEntries(docs.map((doc) => [doc.id, doc.data()]));
}
async function counts({ db }: Library, { id }: Person) {
  const { view_count, visit_count, last_visit_day } = (await db.doc(`users/${id}`).get()).data()!;
  return [view_count, visit_count, last_visit_day];
}

test("a visit counts once a day, however many requests and restarts there are", async () => {
  const { library, nextDay } = openOn("2026-12-31");
  const [rui, sofia] = [await member(library, "Rui"), await member(library, "Sofia")];
  // A page asks for several things at once, and the visit is not stored yet for any of them.
  await Promise.all([
    visit(library, rui),
    visit(library, rui),
    library.call("GET", "/api/videos", { as: rui }),
    library.call("GET", "/api/videos/taxonomy", { as: rui }),
  ]);
  await visit(library, rui);
  library.restart();
  await visit(library, rui);
  await visit(library, sofia);
  assert.deepEqual(await days(library), { "2026-12-31": { day: "2026-12-31", visits: 2 } });
  assert.deepEqual(await counts(library, rui), [undefined, 1, "2026-12-31"]);

  nextDay();
  await visit(library, rui);
  assert.deepEqual((await days(library))["2027-01-01"], { day: "2027-01-01", visits: 1 });
  assert.deepEqual(await counts(library, rui), [undefined, 2, "2027-01-01"]);
});

test("a view counts once a day for each person and video", async () => {
  const { library, nextDay } = openOn("2026-12-27");
  await addVideo(library, "v1");
  await addVideo(library, "v.2");
  const [rui, sofia] = [await member(library, "Rui"), await member(library, "Sofia")];
  const answers = await Promise.all([
    view(library, rui, "v1"),
    view(library, rui, "v1"),
    view(library, rui, "v.2"),
    view(library, sofia, "v1"),
  ]);
  answers.push(await view(library, rui, "v1"));
  for (const { status, body } of answers)
    assert.deepEqual([status, body], [200, { success: true }]);
  const first = { day: "2026-12-27", visits: 2, views: 3, videos: { v1: 2, "v.2": 1 } };
  assert.deepEqual(await days(library), { "2026-12-27": first });
  assert.deepEqual(await counts(library, rui), [2, 1, "2026-12-27"]);

  nextDay();
  await view(library, rui, "v1");
  assert.deepEqual(await days(library), {
    "2026-12-27": first,
    "2026-12-28": { day: "2026-12-28", visits: 1, views: 1, videos: { v1: 1 } },
  });
  assert.deepEqual(await counts(library, rui), [3, 2, "2026-12-28"]);
});

test("what a person watched is in no document of the database", async () => {
  const { library } = openOn("2026-12-27");
  await addVideo(library, "watched-video");
  const rui = await member(library, "Rui");
  const user = library.db.doc(`users/${rui.id}`);
  const before = (await user.get()).data()!;
  await view(library, rui, "watched-video");

  const after = (await user.get()).data()!;
  assert.deepEqual(after, {
    ...before,
    view_count: 1,
    visit_count: 1,
    last_visit_day: "2026-12-27",
  });
  const collections = await library.db.listCollections();
  assert.deepEqual(collections.map(({ id }) => id).sort(), ["daily_stats", "users", "videos"]);
  const stored = JSON.stringify(await days(library));
  for (const part of [rui.id, rui.uid, rui.name, rui.email]) assert.ok(!stored.includes(part));
  assert.deepEqual(await auditOf(library), []);
});

test("admins are not counted, and people who are not approved neither", async () => {
  const { library } = openOn("2026-12-27");
  await addVideo(library, "v1");
  const ana = await adminOf(library);
  const tiago = await member(library, "Tiago", { status: "pending" });
  await visit(library, ana);
  assert.deepEqual((await view(library, ana, "v1")).body, { success: true });
  assert.equal((await visit(library, tiago)).status, 403);
  assert.equal((await view(library, tiago, "v1")).status, 403);
  assert.deepEqual(await days(library), {});
  assert.deepEqual(await counts(library, ana), [undefined, undefined, undefined]);
});

test("a video the person may not see answers like a missing one, and counts nothing", async () => {
  const { library } = openOn("2026-12-27");
  await addVideo(library, "secret", { class_level: "Advanced" });
  const rui = await member(library, "Rui", { allowed_classes: ["Beginner"] });
  const [hidden, missing] = [await view(library, rui, "secret"), await view(library, rui, "nope")];
  assert.equal(hidden.status, 404);
  assert.equal(hidden.text, missing.text);
  assert.equal((await library.call("POST", "/api/videos/view", { as: rui, body: {} })).status, 400);
  assert.deepEqual(await days(library), { "2026-12-27": { day: "2026-12-27", visits: 1 } });
  assert.deepEqual(await counts(library, rui), [undefined, 1, "2026-12-27"]);
});

test("a count that fails stops no page, names nobody in the log, and is tried again", async (t) => {
  const lines: string[] = [];
  t.mock.method(console, "error", (line: string) => lines.push(line));
  let isBroken = true;
  const { library } = openOn("2026-12-27", {
    broken: (db) =>
      new Proxy(db, {
        get(target, key) {
          const value: unknown = Reflect.get(target, key);
          if (typeof value !== "function") return value;
          if (key !== "batch" || !isBroken) return value.bind(target);
          return () => {
            const written: string[] = [];
            const write = (ref: { path: string }, fields: unknown) =>
              void written.push(ref.path, JSON.stringify(fields));
            const error = () => Object.assign(new Error(`No entity: ${written}`), { code: 5 });
            return { set: write, update: write, commit: () => Promise.reject(error()) };
          };
        },
      }) as Firestore,
  });
  await addVideo(library, "watched-video");
  const rui = await member(library, "Rui");
  const page = await library.call("GET", "/api/videos/watched-video", { as: rui });
  assert.deepEqual([page.status, page.body.id], [200, "watched-video"]);
  const refused = await view(library, rui, "watched-video");
  assert.deepEqual([refused.status, refused.body.code], [503, "unavailable"]);

  assert.equal(lines.length, 3);
  assert.match(lines[0]!, /A visit was not saved.*code 5/);
  assert.ok(lines.some((line) => /POST \/api\/videos\/view 503/.test(line)));
  for (const part of [rui.id, rui.uid, rui.name, "watched-video"]) {
    assert.ok(!lines.join().includes(part), part);
  }

  isBroken = false;
  assert.equal((await view(library, rui, "watched-video")).status, 200);
  assert.deepEqual(await counts(library, rui), [1, 1, "2026-12-27"]);
});

test("the counts stay with a person, and no other answer has them", async () => {
  const { library } = openOn("2026-12-27");
  await addVideo(library, "v1", { class_level: "Beginner" });
  const ana = await adminOf(library);
  const rui = await member(library, "Rui", {
    allowed_classes: ["Beginner"],
    firebase_uid: "old-uid",
    view_count: 7,
    visit_count: 5,
    last_visit_day: "2026-12-26",
  });
  const answers = [await library.call("POST", "/api/auth/login", { as: rui })];
  await view(library, rui, "v1");
  const put = async (path: string, body?: unknown) => {
    const answer = await library.call("PUT", path, { as: ana, body });
    assert.equal(answer.status, 200, path);
    answers.push(answer);
  };
  await put(`/api/users/${rui.id}/access`, { allowedClasses: ["Beginner", "Advanced"] });
  await put("/api/manage/categories/rename", {
    categoryType: "class",
    oldName: "Beginner",
    newName: "First",
  });
  for (const action of ["promote", "demote", "reject", "approve"]) {
    await put(`/api/users/${rui.id}/${action}`);
  }
  answers.push(await library.call("POST", "/api/auth/login", { as: rui }));
  answers.push(await library.call("GET", "/api/auth/me", { as: rui }));
  answers.push(await library.call("GET", "/api/users", { as: ana }));

  assert.deepEqual(await counts(library, rui), [8, 6, "2026-12-27"]);
  for (const { text } of answers) assert.doesNotMatch(text, /view_?count|visit/i);
});

test("the statistics cover the period asked for, up to today", async () => {
  const { library } = openOn("2027-01-15");
  const ana = await adminOf(library);
  const read = async (query = "") =>
    (await library.call("GET", `/api/stats${query}`, { as: ana })).body;

  const empty = await read();
  assert.equal("since" in empty, false);
  assert.deepEqual(empty.totals, { views: 0, visits: 0, activePeople: 0 });
  assert.deepEqual([empty.videos, empty.events, empty.people], [[], [], []]);
  assert.equal(empty.buckets.length, 30);

  await addVideo(library, "v1", { event: "Gala" });
  await addVideo(library, "v2", { class_level: "Beginner", youtube_title: "" });
  await member(library, "Rui", { view_count: 4, visit_count: 2, last_visit_day: "2026-12-17" });
  await member(library, "Sofia", { visit_count: 9, last_visit_day: "2026-12-16" });
  for (const [day, views, visits, videos] of [
    ["2025-11-30", 1, 1, { v1: 1 }],
    ["2026-01-31", 2, 1, { v2: 2 }],
    ["2026-02-01", 4, 1, { v2: 4 }],
    ["2026-12-16", 8, 1, { gone: 8 }],
    ["2026-12-17", 16, 1, { v1: 16 }],
    ["2027-01-15", 32, 1, { v2: 32 }],
  ] as const) {
    await library.db.doc(`daily_stats/${day}`).set({ day, views, visits, videos });
  }

  // The videos were written behind the back of the server, which remembers the empty list.
  library.restart();
  const month = await read();
  assert.deepEqual(await read("?period=30d"), month);
  assert.equal(month.since, "2025-11-30");
  assert.deepEqual(month.totals, { views: 48, visits: 2, activePeople: 1 });
  assert.deepEqual(month.buckets[0], { start: "2026-12-17", views: 16, visits: 1 });
  assert.deepEqual(month.buckets.at(-1), { start: "2027-01-15", views: 32, visits: 1 });
  assert.deepEqual(month.videos, [
    { id: "v2", name: "Salsa", count: 32 },
    { id: "v1", name: "Title v1", count: 16 },
  ]);
  assert.deepEqual(month.events, [{ name: "Gala", count: 16 }]);

  const year = await read("?period=12m");
  assert.deepEqual(year.totals, { views: 60, visits: 4, activePeople: 2 });
  assert.equal(year.buckets.length, 12);
  assert.deepEqual(year.buckets[0], { start: "2026-02", views: 4, visits: 1 });
  assert.deepEqual(year.buckets[10], { start: "2026-12", views: 24, visits: 2 });

  const all = await read("?period=all");
  assert.equal(all.totals.views, 63);
  assert.equal(all.buckets.length, 15);
  assert.deepEqual(all.buckets[0], { start: "2025-11", views: 1, visits: 1 });
  // Nothing about a person is stored by day, so their numbers are the same in every period.
  assert.deepEqual(all.people, month.people);
  assert.deepEqual(
    month.people.map(({ name, views, visits, lastVisit }: Record<string, unknown>) => [
      name,
      views,
      visits,
      lastVisit,
    ]),
    [
      ["Rui", 4, 2, "2026-12-17"],
      ["Sofia", 0, 9, "2026-12-16"],
    ],
  );

  const wrong = await library.call("GET", "/api/stats?period=7d", { as: ana });
  assert.deepEqual([wrong.status, wrong.body.code], [400, "invalid"]);
});
