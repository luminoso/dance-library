import assert from "node:assert/strict";
import test from "node:test";
import { formatDay, today } from "../src/lib/dates.ts";
import { pickLanguage, translate } from "../src/lib/language.ts";

test("the saved language wins, then the browser's order, then Portuguese", () => {
  const rows: [string | null, string[], string][] = [
    ["en-GB", ["pt-PT"], "en-GB"],
    ["pt-PT", ["en-GB"], "pt-PT"],
    [null, ["en-GB", "pt-PT"], "en-GB"],
    [null, ["pt-BR", "en-GB"], "pt-PT"],
    [null, ["fr-FR", "en-US"], "en-GB"],
    [null, ["fr-FR"], "pt-PT"],
    [null, [], "pt-PT"],
    ["klingon", ["en"], "en-GB"],
  ];
  for (const [saved, preferred, language] of rows) {
    assert.equal(pickLanguage(saved, preferred), language, `${saved} and ${preferred.join()}`);
  }
});

test("a text takes its values as they are", () => {
  const texts = { a: { b: "{{n}} of {{n}}, {{name}}" } };
  assert.equal(translate(texts, "a.b", { n: 2, name: "$& $1" }), "2 of 2, $& $1");
  assert.equal(translate(texts, "a.b", { n: 0 }), "0 of 0, {{name}}");
  assert.equal(translate(texts, "a"), "a");
  assert.equal(translate(texts, "a.b.c.d"), "a.b.c.d");
});

test("a class date is the same day everywhere", () => {
  const options = { day: "numeric", month: "numeric", year: "numeric" } as const;
  assert.equal(formatDay("2026-01-10", "en-GB", options), "10/01/2026");
  assert.equal(formatDay("2026-01-10T00:00:00.000Z", "en-GB", options), "10/01/2026");
});

test("today is the local day, padded for a date field", () => {
  assert.equal(today(new Date(2026, 0, 5, 23, 59)), "2026-01-05");
  assert.equal(today(new Date(2026, 11, 31, 0, 1)), "2026-12-31");
});
