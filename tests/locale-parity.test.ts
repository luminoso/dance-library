import assert from "node:assert/strict";
import { globSync, readFileSync } from "node:fs";
import test from "node:test";
import { translate } from "../src/lib/language.ts";
import enGB from "../src/locales/en-GB.json" with { type: "json" };
import ptPT from "../src/locales/pt-PT.json" with { type: "json" };

const keys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

test("both locales have the same keys", () => {
  assert.deepEqual(keys(ptPT).sort(), keys(enGB).sort());
});

test("both locales fill in the same values", () => {
  const values = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();
  for (const key of keys(enGB)) {
    assert.deepEqual(values(translate(ptPT, key)), values(translate(enGB, key)), key);
  }
});

test("every text the website asks for by name exists", () => {
  const source = globSync("src/**/*.tsx").map((file) => readFileSync(file, "utf8"));
  const asked = source.flatMap((code) =>
    [...code.matchAll(/\bt\(\s*"([\w.]+)"/g)].map((match) => match[1]!),
  );
  assert.ok(asked.length > 100);
  const known = new Set(keys(enGB));
  assert.deepEqual(
    asked.filter((key) => !known.has(key)),
    [],
  );
});
