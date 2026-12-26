// Prints the changelog of one version. Fails when there is none, so nothing is released undescribed.
import { readFileSync } from "node:fs";

const version = process.argv[2];
const changelog = readFileSync(new URL("../CHANGELOG.md", import.meta.url), "utf8");
// "[0.9.0] - 2026-12-26", or "0.8.1" as headings were before.
const section = changelog
  .split(/^## /m)
  .slice(1)
  .find((s) => /^\[?([^\]\s]+)/.exec(s)?.[1] === version);
const notes = section?.split("\n").slice(1).join("\n").trim();
if (!notes) {
  console.error(`CHANGELOG.md says nothing about ${version}`);
  process.exit(1);
}
console.log(notes);
