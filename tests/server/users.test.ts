import assert from "node:assert/strict";
import test from "node:test";
import { adminOf, auditOf, member, openLibrary, unreachable, type Library } from "./library.ts";

const names = (body: { data: { name: string }[] }) => body.data.map(({ name }) => name);
const stored = async ({ db }: Library, id: string) => (await db.doc(`users/${id}`).get()).data()!;

test("the list has everyone, newest first, and people without a date at the end", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  await member(library, "Tiago", { status: "pending", created_at: new Date("2026-03-01") });
  await member(library, "Ines", { status: "pending", created_at: "2026-02-01T00:00:00.000Z" });
  await member(library, "Marta", {
    status: "rejected",
    created_at: { _seconds: Date.parse("2026-04-01") / 1000, _nanoseconds: 0 },
  });
  // As the oldest versions stored them.
  await library.db.doc("users/old").set({
    firebase_uid: "old",
    name: "Carla",
    email: "carla@example.com",
    status: "approved",
    role: "user",
  });

  const everyone = await library.call("GET", "/api/users", { as: ana });
  assert.deepEqual(names(everyone.body), ["Marta", "Tiago", "Ines", "Ana", "Carla"]);
  assert.equal(everyone.body.total, 5);
  const carla = everyone.body.data.at(-1);
  assert.deepEqual(
    [carla.id, carla.createdAt, carla.allowedClasses, carla.hasEventAccess],
    ["old", "", [], false],
  );

  const pending = await library.call("GET", "/api/users?status=pending", { as: ana });
  assert.deepEqual(names(pending.body), ["Tiago", "Ines"]);
  assert.equal(pending.body.total, 2);
  const bad = await library.call("GET", "/api/users?status=nope", { as: ana });
  assert.deepEqual([bad.status, bad.body.code], [400, "invalid"]);
});

test("approve, promote, access, demote and reject each change their own fields", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  const rui = await member(library, "Rui", { status: "pending", allowed_classes: ["Beginner"] });
  const put = async (action: string, body?: unknown) => {
    const answer = await library.call("PUT", `/api/users/${rui.id}/${action}`, { as: ana, body });
    assert.equal(answer.status, 200, action);
    const { status, role, allowedClasses, hasEventAccess, id } = answer.body.updatedUser;
    assert.equal(id, rui.id);
    const now = await stored(library, rui.id);
    assert.deepEqual(
      [now.status, now.role, now.allowed_classes, now.has_event_access],
      [status, role, allowedClasses, hasEventAccess],
    );
    return [status, role, allowedClasses, hasEventAccess];
  };

  assert.deepEqual(await put("approve"), ["approved", "user", ["Beginner"], false]);
  assert.deepEqual(await put("promote"), ["approved", "admin", ["Beginner"], false]);
  const access = { allowedClasses: [" Advanced ", "Beginner"], hasEventAccess: true };
  assert.deepEqual(await put("access", access), [
    "approved",
    "admin",
    [" Advanced ", "Beginner"],
    true,
  ]);
  assert.deepEqual(await put("demote"), ["approved", "user", [" Advanced ", "Beginner"], true]);
  assert.deepEqual(await put("reject"), ["rejected", "user", [" Advanced ", "Beginner"], true]);

  const { email } = rui;
  assert.deepEqual(
    (await auditOf(library)).map(({ user_id, user_name, kind, operands }) => {
      assert.deepEqual([user_id, user_name], [ana.id, "Ana"]);
      return [kind, operands];
    }),
    [
      ["approvedUser", { userName: "Rui", email, fromStatus: "pending" }],
      ["promotedUser", { userName: "Rui" }],
      [
        "updatedUserAccess",
        { userName: "Rui", allowedClasses: [" Advanced ", "Beginner"], hasEventAccess: true },
      ],
      ["demotedUser", { userName: "Rui" }],
      ["rejectedUser", { userName: "Rui", email }],
    ],
  );
});

test("access needs both fields", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  const rui = await member(library, "Rui", { allowed_classes: ["Beginner"] });
  for (const body of [
    {},
    { allowedClasses: [] },
    { hasEventAccess: true },
    { allowedClasses: "Beginner", hasEventAccess: true },
    { allowedClasses: [" "], hasEventAccess: true },
    { allowedClasses: [], hasEventAccess: "yes" },
  ]) {
    const answer = await library.call("PUT", `/api/users/${rui.id}/access`, { as: ana, body });
    assert.deepEqual([answer.status, answer.body.code], [400, "invalid"], JSON.stringify(body));
  }
  assert.deepEqual((await stored(library, rui.id)).allowed_classes, ["Beginner"]);
});

test("nobody rejects or demotes themselves", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  await adminOf(library, "João");
  for (const action of ["reject", "demote"]) {
    const answer = await library.call("PUT", `/api/users/${ana.id}/${action}`, { as: ana });
    assert.deepEqual([answer.status, answer.body.code], [400, "self_change"]);
  }
  const { status, role } = await stored(library, ana.id);
  assert.deepEqual([status, role], ["approved", "admin"]);
});

for (const action of ["reject", "demote"]) {
  test(`two admins who ${action} each other at the same moment leave one`, async () => {
    let waiting = 0;
    let open = () => {};
    const both = new Promise<void>((resolve) => (open = resolve));
    const library = openLibrary({
      // Holds each change until the other one is past its own admin check.
      broken: (db) =>
        new Proxy(db, {
          get(target, key) {
            const value: unknown = Reflect.get(target, key);
            if (typeof value !== "function") return value;
            if (key !== "runTransaction") return value.bind(target);
            return async (...args: unknown[]) => {
              if (++waiting === 2) open();
              await both;
              return value.apply(target, args);
            };
          },
        }),
    });
    const [ana, joao] = [await adminOf(library), await adminOf(library, "João")];
    // Neither counts: one is not approved, the other not an admin.
    await member(library, "Rita", { role: "admin", status: "pending" });
    await member(library, "Rui");

    const answers = await Promise.all([
      library.call("PUT", `/api/users/${joao.id}/${action}`, { as: ana }),
      library.call("PUT", `/api/users/${ana.id}/${action}`, { as: joao }),
    ]);
    answers.sort((a, b) => a.status - b.status);
    assert.deepEqual(
      answers.map(({ status }) => status),
      [200, 409],
    );
    assert.equal(answers[1]!.body.code, "last_admin");
    assert.equal((await auditOf(library)).length, 1);
  });
}

test("an unknown user is 404, whatever the address holds", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  for (const id of ["nope", "a%2Fb", "__x__", "x".repeat(2000), "%FF"]) {
    for (const action of ["approve", "reject", "promote", "demote"]) {
      const answer = await library.call("PUT", `/api/users/${id}/${action}`, { as: ana });
      assert.deepEqual([answer.status, answer.body.code], [404, "not_found"], `${action} ${id}`);
    }
  }
  const body = { allowedClasses: [], hasEventAccess: false };
  assert.equal(
    (await library.call("PUT", "/api/users/nope/access", { as: ana, body })).status,
    404,
  );
  assert.deepEqual(await auditOf(library), []);
});

test("delete rejected removes only them, and is recorded only when there were any", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  await member(library, "Tiago", { status: "pending" });
  await member(library, "Marta", { status: "rejected" });
  await member(library, "Rita", { status: "rejected" });
  const remove = async () =>
    (await library.call("DELETE", "/api/users/rejected", { as: ana })).body;
  assert.deepEqual(await remove(), { deletedCount: 2 });
  assert.deepEqual(await remove(), { deletedCount: 0 });
  const { docs } = await library.db.collection("users").get();
  assert.deepEqual(docs.map((doc) => doc.get("name")).sort(), ["Ana", "Tiago"]);
  assert.deepEqual(
    (await auditOf(library)).map(({ kind, operands }) => [kind, operands]),
    [["deletedRejectedUsers", { count: 2 }]],
  );
});

test("a change stands when its audit event cannot be saved", async (t) => {
  const lines = t.mock.method(console, "error", () => {}).mock;
  const library = openLibrary({ broken: unreachable("audit_logs") });
  const ana = await adminOf(library);
  const rui = await member(library, "Rui", { status: "pending" });
  const { status } = await library.call("PUT", `/api/users/${rui.id}/approve`, { as: ana });
  assert.equal(status, 200);
  assert.equal((await stored(library, rui.id)).status, "approved");
  assert.match(String(lines.calls[0]!.arguments), /approvedUser was not saved/);
});
