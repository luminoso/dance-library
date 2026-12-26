import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { test } from "node:test";

const notes = (version: string) =>
  spawnSync("node", ["scripts/release-notes.mjs", version], { encoding: "utf8" });

test("release notes are read under new and old headings", () => {
  const { stdout } = notes("0.9.0");
  assert.match(stdout, /^### Added/);
  assert.doesNotMatch(stdout, /^## /m);
  assert.match(notes("0.8.1").stdout, /^- Deleting a class level/);
});

test("a version without its own heading is refused", () => {
  for (const version of ["0.9", "9.9.9"]) assert.equal(notes(version).status, 1);
});
