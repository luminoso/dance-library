import assert from "node:assert/strict";
import test from "node:test";
import enGB from "../src/locales/en-GB.json" with { type: "json" };
import ptPT from "../src/locales/pt-PT.json" with { type: "json" };
import { AUDIT_KINDS, type VideoChange } from "../shared/types.ts";
import { AUDIT_GROUPS } from "../src/lib/audit-event.ts";

/** Every field videoDiff reports. dateAdded is no longer compared, but stored events can still name it. */
const FIELDS = Object.keys({
  youtubeVideoId: true,
  danceName: true,
  date: true,
  dateAdded: true,
  videoLength: true,
  classLevel: true,
  event: true,
  description: true,
  moveAdded: true,
  moveRemoved: true,
  moveRenamed: true,
  moveRetimed: true,
} satisfies Record<VideoChange["field"] | "dateAdded", true>);

test("every kind belongs to exactly one audit group", () => {
  assert.deepEqual(Object.values(AUDIT_GROUPS).flat().sort(), [...AUDIT_KINDS].sort());
});

const required = [
  ...AUDIT_KINDS.map((kind) => `auditLog.${kind}`),
  ...FIELDS.map((field) => `auditLog.fields.${field}`),
  "auditLog.tagTypes.dance",
  "auditLog.tagTypes.move",
  "auditLog.categoryTypes.class",
  "auditLog.categoryTypes.event",
  "auditLog.units.videos",
  "auditLog.units.moves",
  "auditLog.yesNo.true",
  "auditLog.yesNo.false",
  "manageUsers.status.pending",
  "manageUsers.status.approved",
  "manageUsers.status.rejected",
  "auditLog.change",
  "auditLog.changes_prefix",
  "auditLog.none",
  "auditLog.inDance",
  "auditLog.eventAccess",
  "uploadForm.dateLabel",
  ...[...Object.keys(AUDIT_GROUPS), "other"].map((group) => `auditLog.groups.${group}`),
];

const lookup = (locale: unknown, key: string): unknown =>
  key.split(".").reduce<any>((value, part) => (value == null ? undefined : value[part]), locale);

for (const [name, locale] of [
  ["en-GB", enGB],
  ["pt-PT", ptPT],
] as const) {
  test(`${name} resolves every key renderAuditEvent can build`, () => {
    const missing = required.filter((key) => typeof lookup(locale, key) !== "string");
    assert.deepEqual(missing, []);
  });
}
