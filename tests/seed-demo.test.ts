import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";

const emulators = {
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:1",
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:1",
  FIREBASE_PROJECT_ID: "demo-x",
};

const refused: [string, Record<string, string>][] = [
  ["without the Firestore emulator", { ...emulators, FIRESTORE_EMULATOR_HOST: "" }],
  ["without the Auth emulator", { ...emulators, FIREBASE_AUTH_EMULATOR_HOST: "" }],
  ["for a project that is not a demo", { ...emulators, FIREBASE_PROJECT_ID: "my-project-id" }],
];

for (const [name, env] of refused) {
  test(`the demo data is refused ${name}`, () => {
    const { status, stderr } = spawnSync(process.execPath, ["scripts/seed-demo.ts"], {
      env,
      encoding: "utf8",
    });
    assert.equal(status, 1);
    assert.match(stderr, /only runs with/);
  });
}
