import assert from "node:assert/strict";
import test from "node:test";
import { canRead, type Viewer, type VideoAccess } from "../server/visibility.ts";

const admin: Viewer = { role: "admin", status: "approved" };
const beginner: Viewer = {
  role: "user",
  status: "approved",
  allowed_classes: ["Beginner"],
  has_event_access: false,
};

const publicVideo: VideoAccess = { class_level: "", event: "" };
const advancedClass: VideoAccess = { class_level: "Advanced", event: "" };

const rows: [string, Viewer | null, VideoAccess, boolean][] = [
  ["an anonymous crawler reads a public video", null, publicVideo, true],
  ["an anonymous crawler is refused a restricted video", null, advancedClass, false],
  ["an approved viewer without the class level is refused", beginner, advancedClass, false],
  [
    "an approved viewer with the class level reads it",
    beginner,
    { class_level: "Beginner", event: "" },
    true,
  ],
  ["an admin reads a restricted video", admin, advancedClass, true],
];

for (const [name, viewer, video, expected] of rows) {
  test(name, () => {
    assert.equal(canRead(viewer, video), expected);
  });
}
