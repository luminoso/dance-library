import assert from "node:assert/strict";
import { Agent } from "node:http";
import test from "node:test";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { keysUnreachable } from "../server/auth.ts";

// The real SDK with no way out to the network, so a new version that words its errors differently fails here.
class Offline extends Agent {
  override createConnection(): never {
    throw Object.assign(new Error("connect ECONNREFUSED"), { code: "ECONNREFUSED" });
  }
}
const httpAgent = new Offline();
const auth = getAuth(initializeApp({ projectId: "demo-x", httpAgent }));

const part = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
const token = (header: object, payload: object) =>
  [
    part({ alg: "RS256", kid: "k", typ: "JWT", ...header }),
    part({
      iss: "https://securetoken.google.com/demo-x",
      aud: "demo-x",
      sub: "u",
      iat: now,
      exp: now + 3600,
      ...payload,
    }),
    "c2ln",
  ].join(".");
const verify = (idToken: string, by = auth) =>
  by.verifyIdToken(idToken).then(
    () => assert.fail("accepted"),
    (error: unknown) => error,
  );

test("a key service out of reach is not a bad token", async () => {
  const error = await verify(token({}, {}));
  assert.ok(keysUnreachable(error), String(error));
});

for (const [name, bad] of [
  ["garbage", "garbage"],
  ["broken JSON", "a.b.c"],
  ["an empty payload", `${part({ alg: "RS256", kid: "k" })}..c2ln`],
  ["an unsigned token", token({ alg: "none" }, {})],
  ["another project's token", token({}, { aud: "other" })],
  ["another issuer's token", token({}, { iss: "https://example.com" })],
  ["a token without a key ID", token({ kid: undefined }, {})],
  ["a token without a user", token({}, { sub: "" })],
] as const) {
  test(`${name} is refused as a token`, async () => {
    const error = await verify(bad);
    assert.ok(!keysUnreachable(error), String(error));
  });
}

test("an Auth emulator out of reach is not a bad token", async () => {
  process.env.FIREBASE_AUTH_EMULATOR_HOST = "127.0.0.1:1";
  try {
    const emulated = getAuth(initializeApp({ projectId: "demo-x", httpAgent }, "emulated"));
    const error = await verify(token({ alg: "none" }, {}).replace(/c2ln$/, ""), emulated);
    assert.ok(keysUnreachable(error), String(error));
  } finally {
    delete process.env.FIREBASE_AUTH_EMULATOR_HOST;
  }
});
