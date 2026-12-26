import assert from "node:assert/strict";
import test from "node:test";
import { Refusal, within } from "../server/http.ts";

test("work that takes too long is answered with 503", async () => {
  await assert.rejects(within(new Promise(() => {}), 5), (error: Refusal) => {
    assert.deepEqual([error.status, error.code], [503, "unavailable"]);
    return true;
  });
});

test("work in time keeps its answer and its error", async () => {
  assert.equal(await within(Promise.resolve(1)), 1);
  await assert.rejects(within(Promise.reject(new Error("no"))), /no/);
});
