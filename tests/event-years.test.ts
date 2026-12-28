import assert from "node:assert/strict";
import test from "node:test";
import type { EventSummary } from "../shared/types.ts";
import { eventsByYear } from "../src/lib/event-years.ts";

const event = (name: string, date?: string, count = 1): EventSummary => ({
  name,
  count,
  date,
  videoId: name,
  dances: [],
});
const years = (events: EventSummary[]) =>
  eventsByYear(events).map(({ year, events }) => [year, events.map(({ name }) => name)]);

test("events are in sections by year, newest first, and those without a date come last", () => {
  const events = [
    event("Autumn", "2026-10-03", 4),
    event("Spring", "2026-04-11T00:00:00.000Z", 5),
    event("Gala", "2024-12-14", 1),
    event("Party", undefined, 2),
    event("Social", undefined, 1),
  ];
  assert.deepEqual(years(events), [
    [2026, ["Autumn", "Spring"]],
    [2024, ["Gala"]],
    [undefined, ["Party", "Social"]],
  ]);
  assert.deepEqual(
    eventsByYear(events).map(({ videoCount }) => videoCount),
    [9, 1, 3],
  );
});

test("an event on the first or the last day of a year stays in it, in every time zone", (t) => {
  const { TZ } = process.env;
  t.after(() => {
    if (TZ === undefined) delete process.env.TZ;
    else process.env.TZ = TZ;
  });
  for (const zone of ["Pacific/Auckland", "America/Los_Angeles", "UTC"]) {
    process.env.TZ = zone;
    assert.deepEqual(
      years([
        event("New year", "2026-01-01T00:00:00.000Z"),
        event("Last night", "2025-12-31T23:59:59.000Z"),
        event("Last day", "2025-12-31"),
      ]),
      [
        [2026, ["New year"]],
        [2025, ["Last night", "Last day"]],
      ],
      zone,
    );
  }
});

test("one year is one section, and no events are none", () => {
  assert.equal(eventsByYear([event("A", "2026-05-01"), event("B", "2026-02-01")]).length, 1);
  assert.deepEqual(eventsByYear([]), []);
});
