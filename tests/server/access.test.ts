import assert from "node:assert/strict";
import test from "node:test";
import { addVideo, adminOf, auditOf, member, openLibrary, signIn } from "./library.ts";

const approved = [
  ["GET", "/api/videos"],
  ["GET", "/api/videos/taxonomy"],
  ["GET", "/api/videos/v1"],
  ["GET", "/api/events"],
  ["POST", "/api/videos/view"],
] as const;
const admins = [
  ["POST", "/api/videos"],
  ["PUT", "/api/videos/v1"],
  ["DELETE", "/api/videos/v1"],
  ["GET", "/api/users"],
  ["PUT", "/api/users/u1/approve"],
  ["PUT", "/api/users/u1/reject"],
  ["PUT", "/api/users/u1/promote"],
  ["PUT", "/api/users/u1/demote"],
  ["PUT", "/api/users/u1/access"],
  ["DELETE", "/api/users/rejected"],
  ["PUT", "/api/manage/tags/rename"],
  ["POST", "/api/manage/tags/merge"],
  ["DELETE", "/api/manage/tags/dance/Salsa"],
  ["PUT", "/api/manage/categories/rename"],
  ["POST", "/api/manage/categories/merge"],
  ["DELETE", "/api/manage/categories/class/Beginner"],
  ["GET", "/api/audit"],
  ["GET", "/api/stats"],
] as const;

test("every route turns away people who are signed out, not approved or not an admin", async () => {
  const library = openLibrary();
  await addVideo(library, "v1", { class_level: "Beginner" });
  await library.db.doc("users/u1").set({ name: "U", status: "rejected", role: "user" });
  const outsiders = [
    await signIn("Stranger"),
    await member(library, "Tiago", { status: "pending" }),
    // The status comes before the role.
    await member(library, "Marta", { status: "rejected", role: "admin" }),
  ];
  const rui = await member(library, "Rui");

  for (const [method, path] of [...approved, ...admins]) {
    const out = await library.call(method, path, { body: method === "GET" ? undefined : {} });
    assert.deepEqual([out.status, out.body.code], [401, "signed_out"], path);
    for (const as of outsiders) {
      const { status, body } = await library.call(method, path, { as });
      assert.deepEqual([status, body.code], [403, "not_approved"], `${as.name} ${path}`);
    }
  }
  for (const [method, path] of admins) {
    // The role comes before the body, however broken or large it is.
    const { status, body } = await library.call(method, path, {
      as: rui,
      body: method === "GET" ? undefined : "x".repeat(200_000),
    });
    assert.deepEqual([status, body.code], [403, "not_admin"], path);
  }

  assert.ok((await library.db.doc("videos/v1").get()).exists);
  assert.ok((await library.db.doc("users/u1").get()).exists);
  assert.deepEqual(await auditOf(library), []);
});

test("every route of the app is guarded and in one of the lists above", async () => {
  const library = openLibrary();
  const routes = library.routes.filter(
    ({ method, path }) => method !== "ALL" && path.startsWith("/api/") && path !== "/api/config",
  );
  assert.ok(routes.length);
  for (const { method, path } of routes) {
    const { status } = await library.call(method, path.replace(/:\w+/g, "x"));
    assert.equal(status, 401, `${method} ${path} answers people who are signed out`);
    if (path.startsWith("/api/auth/")) continue;
    const pattern = new RegExp(`^${path.replace(/:\w+/g, "[^/]+")}$`);
    assert.ok(
      [...approved, ...admins].some(([verb, known]) => verb === method && pattern.test(known)),
      `add ${method} ${path} to "admins", or to "approved" when every approved user may call it`,
    );
  }
});

test("an unknown address under /api is a JSON 404 without signing in", async () => {
  const library = openLibrary();
  for (const path of ["/api", "/api/", "/api/nope", "/api/auth/nope"]) {
    const { status, body } = await library.call("GET", path);
    assert.deepEqual([status, body.code], [404, "not_found"], path);
  }
  const wrongMethod = await library.call("DELETE", "/api/config");
  assert.equal(wrongMethod.status, 404);
});

test("the settings for the website need no sign-in and hold nothing else", async () => {
  const library = openLibrary({ env: { ADMIN_EMAIL: "boss@example.com" } });
  const { status, body, text } = await library.call("GET", "/api/config");
  assert.equal(status, 200);
  assert.deepEqual(Object.keys(body).sort(), [
    "authEmulator",
    "contactEmail",
    "firebase",
    "version",
  ]);
  assert.equal(body.contactEmail, "school@example.com");
  assert.equal(body.authEmulator, `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}`);
  assert.doesNotMatch(text, /boss/);
  assert.deepEqual((await library.call("GET", "/health")).body, { status: "ok" });
});

test("a body that is broken or over 100 kB is refused before anything changes", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  const send = (body: BodyInit, init: RequestInit = {}) =>
    library.request("/api/manage/tags/rename", {
      method: "PUT",
      headers: { Authorization: `Bearer ${ana.token}` },
      body,
      ...init,
    });
  const broken = await send("{oops");
  assert.equal(broken.status, 400);
  assert.equal(((await broken.json()) as { code: string }).code, "invalid");

  const large = JSON.stringify({ oldName: "x".repeat(100_000) });
  const stream = new Blob([large]).stream();
  for (const answer of [
    await send(large, { headers: { ...auth(ana), "Content-Length": String(large.length) } }),
    await send(stream, { duplex: "half" } as RequestInit),
  ]) {
    assert.equal(answer.status, 413);
    assert.equal(((await answer.json()) as { code: string }).code, "invalid");
    assert.equal(answer.headers.get("Cache-Control"), "no-store");
  }
  assert.deepEqual(await auditOf(library), []);
});
const auth = ({ token }: { token: string }) => ({ Authorization: `Bearer ${token}` });

test("an unexpected failure is 500 without its reason, and one line in the log", async (t) => {
  const lines: string[] = [];
  t.mock.method(console, "error", (line: string) => lines.push(line));
  const library = openLibrary({
    broken: (db) =>
      new Proxy(db, {
        get: (target, key) => {
          if (key === "runTransaction") return () => Promise.reject(new Error("secret detail"));
          const value: unknown = Reflect.get(target, key);
          return typeof value === "function" ? value.bind(target) : value;
        },
      }),
  });
  const ana = await adminOf(library);
  const { status, body, text } = await library.call("DELETE", "/api/users/rejected", { as: ana });
  assert.equal(status, 500);
  assert.equal(body.code, "failed");
  assert.doesNotMatch(text, /secret|at /);
  assert.equal(lines.length, 1);
  const line = JSON.parse(lines[0]!);
  assert.equal(line.severity, "ERROR");
  assert.equal(line.message, "DELETE /api/users/rejected 500");
  assert.match(line.error, /secret detail/);
});
