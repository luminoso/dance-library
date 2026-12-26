import assert from "node:assert/strict";
import test from "node:test";
import { becomePublic, replaceClassLevel, type VideoAccess } from "../server/visibility.ts";

const beginner: VideoAccess = { class_level: "Beginner", event: "" };
const beginnerWithoutEventField: VideoAccess = { class_level: "Beginner" };
const beginnerAtCongress: VideoAccess = { class_level: "Beginner", event: "Congress" };
const congress: VideoAccess = { class_level: null, event: "Congress" };

test("deleting a class level makes public only the videos without an event", () => {
  assert.deepEqual(
    becomePublic([beginner, beginnerWithoutEventField, beginnerAtCongress], "class_level", ""),
    [beginner, beginnerWithoutEventField],
  );
});

test("deleting an event makes public only the videos without a class level", () => {
  assert.deepEqual(becomePublic([congress, beginnerAtCongress], "event", ""), [congress]);
});

test("renaming a category makes no video public", () => {
  assert.deepEqual(becomePublic([beginner, beginnerAtCongress], "class_level", "Level 1"), []);
});

test("a renamed class level keeps its place in the allowed list", () => {
  assert.deepEqual(replaceClassLevel(["Beginner", "Advanced"], "Beginner", "Level 1"), [
    "Level 1",
    "Advanced",
  ]);
});

test("merging into a class level the user already has leaves it once", () => {
  assert.deepEqual(replaceClassLevel(["Advanced", "Beginner"], "Beginner", "Advanced"), [
    "Advanced",
  ]);
});

test("a deleted class level leaves the allowed list", () => {
  assert.deepEqual(replaceClassLevel(["Beginner", "Advanced"], "Beginner", ""), ["Advanced"]);
});
