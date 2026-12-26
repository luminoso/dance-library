import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import test from "node:test";
import { readSettings } from "../server/env.ts";

const env = {
  FIREBASE_PROJECT_ID: "my-project-id",
  FIREBASE_API_KEY: "key",
  FIREBASE_AUTH_DOMAIN: "my-project-id.firebaseapp.com",
  FIREBASE_APP_ID: "app",
  CLIENT_URL: "https://library.example.com/",
};
const emulators = {
  FIREBASE_AUTH_EMULATOR_HOST: "127.0.0.1:9099",
  FIRESTORE_EMULATOR_HOST: "127.0.0.1:8181",
};

test("the server stops and names every missing setting", () => {
  const { status, stderr } = spawnSync(process.execPath, ["server/index.ts"], {
    env: { FIREBASE_API_KEY: "key", CLIENT_URL: "" },
    encoding: "utf8",
  });
  assert.equal(status, 1);
  assert.match(
    stderr,
    /^Missing settings: FIREBASE_PROJECT_ID, FIREBASE_AUTH_DOMAIN, FIREBASE_APP_ID, CLIENT_URL$/m,
  );
});

test("the optional settings may be left out", () => {
  const settings = readSettings(env);
  assert.equal(settings.port, 3001);
  assert.equal(settings.clientUrl, "https://library.example.com");
  assert.equal(settings.ogImage, "https://library.example.com/og-default.png");
  assert.equal(settings.adminEmail, "");
  assert.equal(settings.app.contactEmail, "");
  assert.equal(settings.app.authEmulator, "");
});

test("the preview image can be a path or live on another site", () => {
  const image = (OG_IMAGE: string) => readSettings({ ...env, OG_IMAGE }).ogImage;
  assert.equal(image("/school.jpg"), "https://library.example.com/school.jpg");
  assert.equal(image("https://cdn.example.com/a.jpg"), "https://cdn.example.com/a.jpg");
});

test("an address without a scheme is refused", () => {
  for (const CLIENT_URL of ["library.example.com", "localhost:3000"]) {
    assert.throws(() => readSettings({ ...env, CLIENT_URL }), /CLIENT_URL must start with/);
  }
});

test("the browser gets the emulator address it can reach", () => {
  const demo = { ...env, ...emulators, FIREBASE_PROJECT_ID: "demo-x" };
  assert.equal(readSettings(demo).app.authEmulator, "http://127.0.0.1:9099");
  const AUTH_EMULATOR_PUBLIC_URL = "http://localhost:9099";
  assert.equal(
    readSettings({ ...demo, AUTH_EMULATOR_PUBLIC_URL }).app.authEmulator,
    AUTH_EMULATOR_PUBLIC_URL,
  );
  // Without the emulator the setting does nothing.
  assert.equal(readSettings({ ...env, AUTH_EMULATOR_PUBLIC_URL }).app.authEmulator, "");
});

test("an emulator never stands in front of real data", () => {
  const { FIREBASE_AUTH_EMULATOR_HOST } = emulators;
  const refused = [
    { ...env, ...emulators },
    { ...env, FIREBASE_AUTH_EMULATOR_HOST },
    { ...env, FIREBASE_PROJECT_ID: "demo-x", FIREBASE_AUTH_EMULATOR_HOST },
  ];
  for (const settings of refused) assert.throws(() => readSettings(settings), /Emulators need/);
});
