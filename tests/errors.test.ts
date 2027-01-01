import assert from "node:assert/strict";
import test from "node:test";
import { ERROR_CODES } from "../shared/types.ts";
import { ApiError, errorKey, hasCode, shouldRetry } from "../src/lib/errors.ts";
import { translate } from "../src/lib/language.ts";
import enGB from "../src/locales/en-GB.json" with { type: "json" };
import ptPT from "../src/locales/pt-PT.json" with { type: "json" };

test("every code has its own text in both languages", () => {
  for (const texts of [enGB, ptPT]) {
    const seen = [...ERROR_CODES, "unreachable"].map((code) => {
      const text = translate(texts, `errors.${code}`);
      assert.notEqual(text, `errors.${code}`, `${code} has no text`);
      return text;
    });
    assert.equal(new Set(seen).size, seen.length);
  }
});

test("the server's code wins over the status, and a status without a code finds one", () => {
  const rows: [ApiError, string][] = [
    [new ApiError(403, { code: "not_admin" }), "errors.not_admin"],
    [new ApiError(409, { code: "last_admin" }), "errors.last_admin"],
    [new ApiError(0), "errors.unreachable"],
    [new ApiError(400), "errors.invalid"],
    [new ApiError(413), "errors.invalid"],
    [new ApiError(401), "errors.signed_out"],
    [new ApiError(404, { message: "gone" }), "errors.not_found"],
    [new ApiError(429), "errors.rate_limited"],
    [new ApiError(502, null), "errors.unavailable"],
    [new ApiError(504), "errors.unavailable"],
    [new ApiError(500, { code: "surprise" as never }), "errors.failed"],
  ];
  for (const [error, key] of rows) assert.equal(errorKey(error), key);
  assert.equal(errorKey(new Error("bug")), "errors.failed");
});

test("only an answer of the library has a code to ask for", () => {
  assert.equal(hasCode(new ApiError(404), "not_found"), true);
  assert.equal(hasCode(new Error("bug"), "failed"), false);
});

test("only a failure that can pass is tried again, twice", () => {
  assert.equal(shouldRetry(0, new ApiError(0)), true);
  assert.equal(shouldRetry(1, new ApiError(503)), true);
  assert.equal(shouldRetry(2, new ApiError(503)), false);
  for (const status of [400, 404, 429, 499]) {
    assert.equal(shouldRetry(0, new ApiError(status)), false, String(status));
  }
  assert.equal(shouldRetry(0, new ApiError(500)), true);
  assert.equal(shouldRetry(0, new Error("bug")), true);
});
