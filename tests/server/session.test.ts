import assert from "node:assert/strict";
import test from "node:test";
import { Timestamp } from "firebase-admin/firestore";
import { adminOf, auditOf, member, openLibrary, signIn, unreachable } from "./library.ts";

const login = "/api/auth/login";

test("a first sign-in makes a pending user stored under the uid, and repeating it is safe", async () => {
  const library = openLibrary();
  const rui = await signIn("Rui");
  assert.equal((await library.call("GET", "/api/auth/me", { as: rui })).body.code, "signed_out");

  const first = await library.call("POST", login, { as: rui, body: { name: "Rui Matos" } });
  assert.equal(first.status, 200);
  assert.equal(first.body.status, "new_pending");
  const { createdAt, updatedAt, ...user } = first.body.user;
  assert.deepEqual(user, {
    id: rui.uid,
    firebaseUid: rui.uid,
    name: "Rui Matos",
    email: rui.email,
    status: "pending",
    role: "user",
    allowedClasses: [],
    hasEventAccess: false,
  });
  assert.equal(createdAt, updatedAt);
  const stored = await library.db.doc(`users/${rui.uid}`).get();
  assert.ok(stored.get("created_at") instanceof Timestamp);

  const again = await library.call("POST", login, { as: rui, body: { name: "Other" } });
  assert.equal(again.body.status, "pending");
  assert.equal(again.body.user.name, "Rui Matos");
  assert.equal((await library.call("GET", "/api/auth/me", { as: rui })).body.user.id, rui.uid);
  assert.deepEqual(await auditOf(library), [
    {
      user_id: rui.uid,
      user_name: "Rui Matos",
      kind: "newUser",
      operands: { userName: "Rui Matos", email: rui.email },
    },
  ]);
});

test("the name comes from the token when the body has none", async () => {
  const library = openLibrary();
  const answer = await library.call("POST", login, { as: await signIn("Tiago") });
  assert.equal(answer.body.user.name, "Tiago");
});

test("first sign-ins at the same moment make one user", async () => {
  const library = openLibrary();
  const rui = await signIn("Rui");
  const answers = await Promise.all(
    Array.from({ length: 5 }, () => library.call("POST", login, { as: rui, body: {} })),
  );
  assert.deepEqual(answers.map(({ body }) => body.status).sort(), [
    "new_pending",
    "pending",
    "pending",
    "pending",
    "pending",
  ]);
  assert.equal((await library.db.collection("users").get()).size, 1);
  assert.equal((await auditOf(library)).length, 1);
});

test("a verified Google sign-in takes over the user stored with its address, and keeps the ID", async () => {
  const library = openLibrary();
  const sofia = await member(library, "Sofia", { firebase_uid: "old-uid" });
  const { status, body } = await library.call("POST", login, { as: sofia });
  assert.equal(status, 200);
  assert.equal(body.status, "approved");
  assert.equal(body.user.id, sofia.id);
  assert.equal(body.user.firebaseUid, sofia.uid);
  assert.equal((await library.db.collection("users").get()).size, 1);
});

for (const [name, claims] of [
  ["an unverified address", { email_verified: false }],
  ["another provider", { firebase: { sign_in_provider: "password" } }],
] as const) {
  test(`${name} takes over nobody`, async () => {
    const email = "sofia@example.com";
    const library = openLibrary({
      verifyToken: async () =>
        ({
          uid: "new-uid",
          email,
          email_verified: true,
          firebase: { sign_in_provider: "google.com" },
          ...claims,
        }) as never,
    });
    await member(library, "Sofia", { email, firebase_uid: "old-uid" });
    const { status, body } = await library.call("POST", login, { as: { token: "x" } as never });
    assert.equal(status, 403);
    assert.equal(body.code, "email_not_verified");
    const { docs } = await library.db.collection("users").get();
    assert.deepEqual(
      docs.map((doc) => doc.get("firebase_uid")),
      ["old-uid"],
    );
  });
}

test("a token without an address makes no user", async () => {
  const library = openLibrary({ verifyToken: async () => ({ uid: "u", firebase: {} }) as never });
  const { status, body } = await library.call("POST", login, { as: { token: "x" } as never });
  assert.equal(status, 403);
  assert.equal(body.code, "email_not_verified");
  assert.equal((await library.db.collection("users").get()).size, 0);
});

test("ADMIN_EMAIL makes the first admin, and only while there is none", async () => {
  const boss = await signIn("Ana");
  const library = openLibrary({ env: { ADMIN_EMAIL: ` ${boss.email.toUpperCase()} ` } });
  // Neither of these is an approved admin.
  await member(library, "Rita", { role: "admin", status: "rejected" });
  await member(library, "Rui");

  const other = await library.call("POST", login, { as: await signIn("Tiago") });
  assert.equal(other.body.status, "new_pending");

  const { body } = await library.call("POST", login, { as: boss });
  assert.equal(body.status, "approved");
  assert.equal(body.user.role, "admin");
  assert.equal(body.user.status, "approved");
  assert.equal((await library.call("GET", "/api/users", { as: boss })).status, 200);
  const events = (await auditOf(library)).filter(({ user_id }) => user_id === boss.uid);
  assert.deepEqual(
    events.map(({ kind }) => kind),
    ["newUser", "promotedUser"],
  );

  // Once another admin exists the setting does nothing, even for the same address.
  await adminOf(library, "João");
  await library.db.doc(`users/${boss.uid}`).update({ role: "user", status: "pending" });
  assert.equal((await library.call("POST", login, { as: boss })).body.status, "pending");
});

test("ADMIN_EMAIL also lifts a user who is already stored", async () => {
  const library = openLibrary({ env: { ADMIN_EMAIL: "ana@example.com" } });
  const ana = await signIn("Ana", { email: "ana@example.com" });
  await library.db.doc("users/old").set({
    firebase_uid: ana.uid,
    name: "Ana",
    email: "ana@example.com",
    status: "pending",
    role: "user",
  });
  const { body } = await library.call("POST", login, { as: ana });
  assert.deepEqual([body.user.id, body.status, body.user.role], ["old", "approved", "admin"]);
});

test("ADMIN_EMAIL needs an address that Google verified", async () => {
  const email = "ana@example.com";
  for (const claims of [
    { email_verified: false, firebase: { sign_in_provider: "google.com" } },
    { email_verified: true, firebase: { sign_in_provider: "password" } },
  ]) {
    const library = openLibrary({
      env: { ADMIN_EMAIL: email },
      verifyToken: async () => ({ uid: "u", email, name: "Ana", ...claims }) as never,
    });
    const { body } = await library.call("POST", login, { as: { token: "x" } as never });
    assert.deepEqual([body.status, body.user.role], ["new_pending", "user"]);
  }
});

test("a sign-out is recorded for approved users only", async () => {
  const library = openLibrary();
  const [rui, tiago] = [
    await member(library, "Rui"),
    await member(library, "Tiago", { status: "pending" }),
  ];
  for (const as of [rui, tiago]) {
    const { status, body } = await library.call("POST", "/api/auth/logout", { as });
    assert.equal(status, 200);
    assert.deepEqual(body, { success: true });
  }
  const stranger = await library.call("POST", "/api/auth/logout", { as: await signIn("Nobody") });
  assert.equal(stranger.status, 401);
  assert.deepEqual(
    (await auditOf(library)).map(({ user_name }) => user_name),
    ["Rui"],
  );
});

test("one uid gets 30 sign-ins and sign-outs a minute, and nobody else pays for it", async (t) => {
  t.mock.timers.enable({ apis: ["Date"], now: Date.now() });
  const library = openLibrary();
  const [rui, sofia] = [await member(library, "Rui"), await member(library, "Sofia")];
  for (let i = 0; i < 30; i++) {
    const path = i % 2 ? login : "/api/auth/logout";
    assert.equal((await library.call("POST", path, { as: rui })).status, 200);
  }
  const refused = await library.call("POST", login, { as: rui });
  assert.equal(refused.status, 429);
  assert.equal(refused.body.code, "rate_limited");
  assert.equal(refused.headers.get("Retry-After"), "60");
  assert.equal((await library.call("POST", login, { as: sofia })).status, 200);
  assert.equal((await library.call("GET", "/api/auth/me", { as: rui })).status, 200);

  t.mock.timers.tick(60_000);
  assert.equal((await library.call("POST", login, { as: rui })).status, 200);
});

test("a token that is missing or refused is 401 on every signed-in route", async () => {
  const library = openLibrary();
  const garbage = { token: "garbage" } as never;
  for (const [method, path] of [
    ["POST", login],
    ["GET", "/api/auth/me"],
    ["POST", "/api/auth/logout"],
    ["GET", "/api/videos"],
  ] as const) {
    for (const as of [undefined, garbage]) {
      const { status, body } = await library.call(method, path, { as });
      assert.equal(status, 401, path);
      assert.equal(body.code, "signed_out");
    }
  }
});

test("a database out of reach is 503, never 401, and says nothing about itself", async () => {
  const library = openLibrary({ broken: unreachable() });
  const as = await signIn("Rui");
  for (const [method, path] of [
    ["POST", login],
    ["GET", "/api/auth/me"],
    ["GET", "/api/videos"],
    ["GET", "/api/users"],
  ] as const) {
    const { status, body, text } = await library.call(method, path, { as });
    assert.equal(status, 503, path);
    assert.equal(body.code, "unavailable");
    assert.doesNotMatch(text, /secret/);
  }
});

test("the key service out of reach is 503 too", async () => {
  const library = openLibrary({
    verifyToken: () =>
      Promise.reject(
        Object.assign(new Error("Error while making request: secret host"), {
          code: "auth/argument-error",
        }),
      ),
  });
  const { status, body, text } = await library.call("GET", "/api/auth/me", {
    as: await signIn("Rui"),
  });
  assert.equal(status, 503);
  assert.equal(body.code, "unavailable");
  assert.doesNotMatch(text, /secret/);
});
