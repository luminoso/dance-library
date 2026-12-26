import assert from "node:assert/strict";
import test from "node:test";
import { formatDay, today } from "../src/lib/dates.ts";
import { pickLanguage, translate } from "../src/lib/language.ts";

test("the saved language wins, then Portuguese", () => {
  assert.equal(pickLanguage("en-GB"), "en-GB");
  assert.equal(pickLanguage("pt-PT"), "pt-PT");
  assert.equal(pickLanguage(null), "pt-PT");
  assert.equal(pickLanguage("klingon"), "pt-PT");
});

test("a text takes its values as they are", () => {
  const texts = { a: { b: "{{n}} of {{n}}, {{name}}" } };
  assert.equal(translate(texts, "a.b", { n: 2, name: "$& $1" }), "2 of 2, $& $1");
  assert.equal(translate(texts, "a.b", { n: 0 }), "0 of 0, {{name}}");
  assert.equal(translate(texts, "a"), "a");
  assert.equal(translate(texts, "a.b.c.d"), "a.b.c.d");
});

test("the date of a video is the same day everywhere", () => {
  const options = { day: "numeric", month: "numeric", year: "numeric" } as const;
  assert.equal(formatDay("2026-01-10", "en-GB", options), "10/01/2026");
  assert.equal(formatDay("2026-01-10T00:00:00.000Z", "en-GB", options), "10/01/2026");
});

test("today is the local day, padded for a date field", () => {
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(today(new Date(2026, 11, 31, 0, 1)), "2026-12-31");
});
