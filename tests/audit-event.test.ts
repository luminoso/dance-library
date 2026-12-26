import assert from "node:assert/strict";
import test from "node:test";
import {
  EMPTY_AUDIT_FILTERS,
  auditGroup,
  auditMatcher,
  renderAuditChanges,
  renderAuditEvent,
} from "../src/lib/audit-event.ts";
import { translate } from "../src/lib/language.ts";
import ptPT from "../src/locales/pt-PT.json" with { type: "json" };
import type { AuditEvent } from "../shared/types.ts";

const known = new Set([
  "auditLog.deletedTag",
  "auditLog.renamedCategory",
  "auditLog.updatedVideo",
  "auditLog.updatedUserAccess",
  "auditLog.approvedUser",
]);

/** Stands in for i18n useTranslation: a known key renders with its operands, a missing one returns the key. */
const t = (key: string, options?: Record<string, string | number>): string =>
  known.has(key) ? `${key}(${JSON.stringify(options ?? {})})` : key;

const entry = (overrides: Partial<AuditEvent>): AuditEvent => ({
  id: "a1",
  timestamp: "2026-03-04T10:15:00.000Z",
  userName: "Ana",
  ...overrides,
});

test("a move change names the dance it was limited to", () => {
  const operands = {
    tagType: "move",
    tagName: "Copa",
    affectedCount: 3,
    affectedUnit: "moves",
    dance: "Salsa",
  };
  const translate = (key: string, options?: Record<string, string | number>) =>
    key === "auditLog.inDance" ? `in ${options?.dance}` : t(key, options);
  assert.match(
    renderAuditEvent(entry({ kind: "deletedTag", operands }), translate),
    /^auditLog\.deletedTag\(.*\) in Salsa$/,
  );
});

test("a legacy row renders its English action unchanged", () => {
  assert.equal(
    renderAuditEvent(entry({ action: "Uploaded video for dance: Salsa." }), t),
    "Uploaded video for dance: Salsa.",
  );
});

const operandRows: [string, string, Record<string, unknown>, string][] = [
  [
    "a tag type and a unit",
    "deletedTag",
    { tagType: "move", tagName: "Copa", affectedCount: 3, affectedUnit: "moves" },
    '{"tagType":"auditLog.tagTypes.move","tagName":"Copa","affectedCount":"3","affectedUnit":"auditLog.units.moves"}',
  ],
  [
    "a category type",
    "renamedCategory",
    {
      categoryType: "class",
      oldName: "Beginner",
      newName: "Basics",
      affectedCount: 2,
      affectedUnit: "videos",
    },
    '{"categoryType":"auditLog.categoryTypes.class","oldName":"Beginner","newName":"Basics","affectedCount":"2","affectedUnit":"auditLog.units.videos"}',
  ],
  [
    "a status",
    "approvedUser",
    { userName: "Rui", email: "rui@example.com", fromStatus: "pending" },
    '{"userName":"Rui","email":"rui@example.com","fromStatus":"manageUsers.status.pending"}',
  ],
  [
    "an array",
    "updatedUserAccess",
    { userName: "Rui", allowedClasses: ["Beginner", "Advanced"] },
    '{"userName":"Rui","allowedClasses":"Beginner, Advanced"}',
  ],
  [
    "an empty array",
    "updatedUserAccess",
    { userName: "Rui", allowedClasses: [] },
    '{"userName":"Rui","allowedClasses":"auditLog.none"}',
  ],
];

for (const [name, kind, operands, expected] of operandRows) {
  test(`a known kind translates ${name}`, () => {
    assert.equal(renderAuditEvent(entry({ kind, operands }), t), `auditLog.${kind}(${expected})`);
  });
}

test("an access change says event access only when it was stored with it", () => {
  const operands = { userName: "Rui", allowedClasses: ["Iniciação"] };
  const inPortuguese = (stored: Record<string, unknown>) =>
    renderAuditEvent(entry({ kind: "updatedUserAccess", operands: stored }), (key, values) =>
      translate(ptPT, key, values),
    );
  const text = "Atualizou o acesso de 'Rui'. Níveis de aula: Iniciação.";
  assert.equal(inPortuguese(operands), text);
  assert.equal(
    inPortuguese({ ...operands, hasEventAccess: true }),
    `${text} Acesso a eventos: sim.`,
  );
  assert.equal(
    inPortuguese({ ...operands, hasEventAccess: false }),
    `${text} Acesso a eventos: não.`,
  );
});

test("updatedVideo appends the changes prefix and every change", () => {
  const rendered = renderAuditEvent(
    entry({
      kind: "updatedVideo",
      operands: {
        danceName: "Salsa",
        changes: [
          { field: "danceName", from: "Salsa", to: "Bachata" },
          { field: "classLevel", from: "", to: "Beginner" },
        ],
      },
    }),
    t,
  );
  assert.equal(
    rendered,
    [
      'auditLog.updatedVideo({"danceName":"Salsa"})',
      "auditLog.changes_prefix",
      "auditLog.change; auditLog.change",
    ].join(" "),
  );
});

test("updatedVideo without changes renders only the sentence", () => {
  const rendered = renderAuditEvent(
    entry({ kind: "updatedVideo", operands: { danceName: "Salsa", changes: [] } }),
    t,
  );
  assert.equal(rendered, 'auditLog.updatedVideo({"danceName":"Salsa"})');
});

test("an unknown kind renders the kind and its operands", () => {
  const rendered = renderAuditEvent(entry({ kind: "invented", operands: { a: 1 } }), t);
  assert.equal(rendered, 'invented {"a":1}');
});

test("auditGroup places a known kind in its group", () => {
  assert.equal(auditGroup(entry({ kind: "mergedTag" })), "tags");
});

test("auditGroup gives other for an unknown kind and a legacy row", () => {
  assert.equal(auditGroup(entry({ kind: "invented" })), "other");
  assert.equal(auditGroup(entry({ action: "Uploaded video for dance: Salsa." })), "other");
});

test("renderAuditChanges gives one line per change and none without changes", () => {
  const change = (key: string, options?: Record<string, string | number>): string =>
    key === "auditLog.change" ? `${options?.field}: ${options?.from} -> ${options?.to}` : key;
  const changes = renderAuditChanges(
    entry({
      kind: "updatedVideo",
      operands: {
        changes: [
          { field: "danceName", from: "Salsa", to: "Bachata" },
          { field: "classLevel", from: "", to: "Beginner" },
        ],
      },
    }),
    change,
  );
  assert.deepEqual(changes, [
    "auditLog.fields.danceName: Salsa -> Bachata",
    "auditLog.fields.classLevel: auditLog.none -> Beginner",
  ]);
  assert.deepEqual(
    renderAuditChanges(entry({ kind: "deletedVideo", operands: { danceName: "Salsa" } }), change),
    [],
  );
});

const local = (time: string) => new Date(time).toISOString();
const matches = (
  filters: Partial<typeof EMPTY_AUDIT_FILTERS>,
  overrides: Partial<AuditEvent>,
  text = "Renamed Copa",
): boolean => auditMatcher({ ...EMPTY_AUDIT_FILTERS, ...filters })(entry(overrides), text);

test("the audit search covers the rendered text and the user name, ignoring accents", () => {
  assert.equal(matches({ search: "copa" }, {}), true);
  assert.equal(matches({ search: "joão" }, { userName: "Joao" }), true);
  assert.equal(matches({ search: "Conceicao" }, {}, "Renamed Conceição"), true);
  assert.equal(matches({ search: "salsa" }, {}), false);
});

test("the audit filters narrow by person and by type", () => {
  assert.equal(matches({ who: "Ana" }, {}), true);
  assert.equal(matches({ who: "Rui" }, {}), false);
  assert.equal(matches({ type: "tags" }, { kind: "renamedTag" }), true);
  assert.equal(matches({ type: "videos" }, { kind: "renamedTag" }), false);
});

test("the audit date range takes whole local days at both ends", () => {
  const range = { from: "2026-03-04", to: "2026-03-04" };
  assert.equal(matches(range, { timestamp: local("2026-03-04T00:00") }), true);
  assert.equal(matches(range, { timestamp: local("2026-03-04T23:30") }), true);
  assert.equal(matches(range, { timestamp: local("2026-03-05T00:00") }), false);
  assert.equal(matches(range, { timestamp: local("2026-03-03T23:59") }), false);
});
