import assert from "node:assert/strict";
import test from "node:test";
import type { DailyStats, DanceVideo, User } from "../server/firestore.ts";
import { bucketsOf, summarize } from "../server/stats.ts";

test("30 days end today, across a month, a year and a leap February", () => {
  for (const [today, first, second] of [
    ["2026-12-27", "2026-11-28", "2026-11-29"],
    ["2027-01-15", "2026-12-17", "2026-12-18"],
    ["2028-03-01", "2028-02-01", "2028-02-02"],
    ["2027-03-01", "2027-01-31", "2027-02-01"],
  ] as const) {
    const days = bucketsOf("30d", today);
    assert.equal(days.length, 30);
    assert.deepEqual([days[0], days[1], days.at(-1)], [first, second, today]);
    assert.equal(new Set(days).size, 30);
  }
  assert.ok(bucketsOf("30d", "2028-03-01").includes("2028-02-29"));
});

test("12 months end with this one, also on the last day of a long month", () => {
  const months = [
    ...["2026-02", "2026-03", "2026-04", "2026-05", "2026-06", "2026-07"],
    ...["2026-08", "2026-09", "2026-10", "2026-11", "2026-12", "2027-01"],
  ];
  assert.deepEqual(bucketsOf("12m", "2027-01-01"), months);
  assert.deepEqual(bucketsOf("12m", "2027-01-31"), months);
});

test("all time starts with the month of the first record", () => {
  assert.deepEqual(bucketsOf("all", "2027-02-01", "2026-12-31"), ["2026-12", "2027-01", "2027-02"]);
  assert.deepEqual(bucketsOf("all", "2026-12-27", "2026-12-27"), ["2026-12"]);
  assert.deepEqual(bucketsOf("all", "2026-12-27"), ["2026-12"]);
});

const video = (id: string, fields: Partial<DanceVideo> = {}) =>
  ({ id, dance_name: "Salsa", ...fields }) as DanceVideo;
const user = (name: string, fields: Partial<User> = {}) =>
  ({ id: name, name, status: "approved", role: "user", ...fields }) as User;

test("days add up by month, and a month with nothing is 0", () => {
  const days: DailyStats[] = [
    { day: "2026-10-31", views: 1, visits: 2 },
    { day: "2026-12-01", visits: 1 },
    { day: "2026-12-31", views: 4, visits: 1 },
  ];
  const { buckets, totals } = summarize(bucketsOf("all", "2026-12-31", "2026-10-31"), days, [], []);
  assert.deepEqual(buckets, [
    { start: "2026-10", views: 1, visits: 2 },
    { start: "2026-11", views: 0, visits: 0 },
    { start: "2026-12", views: 4, visits: 2 },
  ]);
  assert.deepEqual(totals, { views: 5, visits: 4, activePeople: 0 });
});

test("a deleted video stays in the total only, and events add up by the one a video has now", () => {
  const days: DailyStats[] = [
    { day: "2026-12-01", views: 10, videos: { a: 3, gone: 5, b: 2 } },
    { day: "2026-12-02", views: 6, videos: { a: 1, b: 2, c: 3 } },
  ];
  const { totals, videos, events } = summarize(
    ["2026-12"],
    days,
    [],
    [
      video("a", { youtube_title: "Zouk" }),
      video("b", { event: "Gala" }),
      video("c", { event: "gala", class_level: "Beginner" }),
      video("never", { event: "Baile" }),
    ],
  );
  assert.equal(totals.views, 16);
  assert.deepEqual(videos, [
    { id: "b", name: "Salsa", count: 4 },
    { id: "a", name: "Zouk", count: 4 },
    { id: "c", name: "Salsa", count: 3 },
  ]);
  assert.deepEqual(events, [{ name: "Gala", count: 7 }]);
});

test("each list stops at ten", () => {
  const ids = Array.from({ length: 12 }, (_, i) => `v${i}`);
  const { videos, events, people } = summarize(
    ["2026-12"],
    [{ day: "2026-12-01", videos: Object.fromEntries(ids.map((id, i) => [id, i + 1])) }],
    ids.map((id) => user(id, { last_visit_day: "2026-12-01" })),
    ids.map((id) => video(id, { event: id })),
  );
  assert.deepEqual([videos.length, events.length, people.length], [10, 10, 10]);
  assert.deepEqual([videos[0]!.id, events[0]!.name], ["v11", "v11"]);
});

test("people are the approved ones who are no admin and came at least once", () => {
  const last_visit_day = "2026-11-20";
  const { people, totals } = summarize(
    ["2026-12"],
    [],
    [
      user("Rui", { view_count: 2, visit_count: 1, last_visit_day }),
      user("Sofia", { view_count: 2, visit_count: 3, last_visit_day: "2026-12-01" }),
      user("Carla", { visit_count: 1, last_visit_day: "2026-12-02" }),
      user("Tiago", { visit_count: 1, last_visit_day }),
      user("Nunca"),
      user("Ana", { role: "admin", view_count: 9, visit_count: 9, last_visit_day }),
      user("Marta", { status: "rejected", view_count: 9, visit_count: 9, last_visit_day }),
    ],
    [],
  );
  assert.deepEqual(
    people.map(({ name, views, visits, lastVisit }) => [name, views, visits, lastVisit]),
    [
      ["Sofia", 2, 3, "2026-12-01"],
      ["Rui", 2, 1, "2026-11-20"],
      ["Carla", 0, 1, "2026-12-02"],
      ["Tiago", 0, 1, "2026-11-20"],
    ],
  );
  assert.equal(totals.activePeople, 2);
});
