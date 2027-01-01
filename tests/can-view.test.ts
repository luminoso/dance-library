import assert from "node:assert/strict";
import test from "node:test";
import { canView, type Viewer, type VideoAccess } from "../server/visibility.ts";

const admin: Viewer = { role: "admin", status: "approved" };
const pendingAdmin: Viewer = { role: "admin", status: "pending" };
const pending: Viewer = { role: "user", status: "pending" };
const rejected: Viewer = { role: "user", status: "rejected" };
const plain: Viewer = { role: "user", status: "approved" };
const beginner: Viewer = {
  role: "user",
  status: "approved",
  allowed_classes: ["Beginner"],
};

const publicVideo: VideoAccess = { class_level: "", event: "" };
const beginnerClass: VideoAccess = { class_level: "Beginner", event: "" };
const advancedClass: VideoAccess = { class_level: "Advanced", event: "" };
const congress: VideoAccess = { class_level: "", event: "Congress" };
const advancedAtCongress: VideoAccess = { class_level: "Advanced", event: "Congress" };
const beginnerAtCongress: VideoAccess = { class_level: "Beginner", event: "Congress" };

const rows: [string, Viewer | null, VideoAccess, boolean][] = [
  ["anonymous sees no public video", null, publicVideo, false],
  ["anonymous sees no restricted video", null, advancedClass, false],
  ["pending user sees nothing", pending, publicVideo, false],
  ["rejected user sees nothing", rejected, publicVideo, false],
  ["anonymous sees no event video", null, congress, false],
  ["pending user sees no event video", pending, congress, false],
  ["rejected user sees no event video", rejected, congress, false],
  ["pending admin sees nothing", pendingAdmin, publicVideo, false],
  ["admin sees a class video", admin, advancedClass, true],
  ["admin sees an event video", admin, congress, true],
  ["approved user sees a public video", plain, publicVideo, true],
  [
    "approved user sees a public video stored as null",
    plain,
    { class_level: null, event: null },
    true,
  ],
  ["allowed class level is visible", beginner, beginnerClass, true],
  ["other class level is hidden", beginner, advancedClass, false],
  ["class level in other capitals is hidden", beginner, { class_level: "beginner" }, false],
  ["class level with an outer space is hidden", beginner, { class_level: "Beginner " }, false],
  ["class level that starts the same is hidden", beginner, { class_level: "Beginner 2" }, false],
  ["event video is visible to every approved user", plain, congress, true],
  ["event video is visible to somebody with a class level", beginner, congress, true],
  ["class video is hidden from a user without class levels", plain, beginnerClass, false],
  ["class video without an event field is hidden too", plain, { class_level: "Beginner" }, false],
  ["both, without the class level", beginner, advancedAtCongress, true],
  ["both, with the class level", beginner, beginnerAtCongress, true],
  ["both, without any class level", plain, advancedAtCongress, true],
];

for (const [name, viewer, video, expected] of rows) {
  test(name, () => {
    assert.equal(canView(viewer, video), expected);
  });
}
