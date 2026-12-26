import assert from "node:assert/strict";
import test from "node:test";
import enUS from "../src/locales/en-US.json" with { type: "json" };
import ptPT from "../src/locales/pt-PT.json" with { type: "json" };

const keys = (node: object, prefix = ""): string[] =>
  Object.entries(node).flatMap(([key, value]) =>
    value && typeof value === "object" ? keys(value, `${prefix}${key}.`) : [`${prefix}${key}`],
  );

test("both locales have the same keys", () => {
  assert.deepEqual(keys(ptPT).sort(), keys(enUS).sort());
});
