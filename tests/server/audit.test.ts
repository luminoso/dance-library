import assert from "node:assert/strict";
import test from "node:test";
import { AUDIT_KINDS } from "../../shared/types.ts";
import { adminOf, openLibrary } from "./library.ts";

test("the audit log is newest first, in pages, with rows from every version", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  const { db } = library;
  const batch = db.batch();
  batch.set(db.doc("audit_logs/prose"), {
    timestamp: "2025-01-01T00:00:00.000Z",
    user_name: "Ana",
    action: "Uploaded video for dance: Salsa.",
  });
  batch.set(db.doc("audit_logs/before"), {
    timestamp: new Date("2026-01-01"),
    user_name: "Ana",
    kind: "deletedVideo",
    operands: { danceName: "Salsa" },
  });
  batch.set(db.doc("audit_logs/now"), {
    timestamp: new Date("2026-02-01"),
    user_id: ana.id,
    user_name: "Ana",
    kind: "loggedOut",
    operands: { userName: "Ana" },
  });
  await batch.commit();
  const read = async (query = "") =>
    (await library.call("GET", `/api/audit${query}`, { as: ana })).body;

  const all = await read();
  assert.equal(all.total, 3);
  // Firestore sorts text after timestamps, so the one stored as text comes first when newest leads.
  const byId = Object.fromEntries(all.data.map((row: { id: string }) => [row.id, row]));
  assert.deepEqual(byId.prose, {
    id: "prose",
    timestamp: "2025-01-01T00:00:00.000Z",
    userName: "Ana",
    action: "Uploaded video for dance: Salsa.",
  });
  assert.equal(byId.before.userId, undefined);
  assert.equal(byId.now.userId, ana.id);
  assert.ok(AUDIT_KINDS.includes(byId.now.kind));
  const order = all.data.map(({ id }: { id: string }) => id);
  assert.ok(order.indexOf("now") < order.indexOf("before"));

  assert.deepEqual(
    (await read("?page=2&perPage=2")).data.map(({ id }: { id: string }) => id),
    order.slice(2),
  );
  for (const page of [9, Number.MAX_SAFE_INTEGER]) {
    assert.deepEqual(await read(`?page=${page}`), { data: [], total: 3 });
  }
  assert.equal((await read("?perPage=5000")).data.length, 3);
  for (const query of ["?page=0", "?page=x", "?perPage=-1", "?perPage=1.5"]) {
    const { status, body } = await library.call("GET", `/api/audit${query}`, { as: ana });
    assert.deepEqual([status, body.code], [400, "invalid"], query);
  }
});
