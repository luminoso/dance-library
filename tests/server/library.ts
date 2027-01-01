import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { createApp } from "../../server/app.ts";
import { readSettings } from "../../server/env.ts";
import type { DanceVideo, User } from "../../server/firestore.ts";

const project = process.env.GCLOUD_PROJECT!;
if (!getApps().length) initializeApp({ projectId: project });

const dist = mkdtempSync(join(tmpdir(), "dance-library-dist-"));
cpSync("index.html", join(dist, "index.html"));
mkdirSync(join(dist, "assets"));
writeFileSync(join(dist, "assets/app-abc123.js"), "export {};\n".repeat(200));
writeFileSync(join(dist, "favicon.svg"), "<svg></svg>");

const environment = {
  FIREBASE_PROJECT_ID: project,
  FIREBASE_API_KEY: "demo-key",
  FIREBASE_AUTH_DOMAIN: "demo.firebaseapp.com",
  FIREBASE_APP_ID: "demo-app",
  CLIENT_URL: "https://library.example.com",
  CONTACT_EMAIL: "school@example.com",
  FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST,
  FIRESTORE_EMULATOR_HOST: process.env.FIRESTORE_EMULATOR_HOST,
};

type Options = {
  env?: Record<string, string>;
  /** Stands in front of the database, to make parts of it fail. */
  broken?: (db: Firestore) => Firestore;
} & Partial<Pick<Parameters<typeof createApp>[0], "verifyToken" | "readTitle" | "dist" | "now">>;

export type Library = ReturnType<typeof openLibrary>;

/** The real app on an empty database of its own: the emulator keeps each project ID apart. */
export function openLibrary({ env = {}, broken = (db) => db, ...deps }: Options = {}) {
  const projectId = `demo-${randomBytes(6).toString("hex")}`;
  const db = getFirestore(initializeApp({ projectId }, projectId));
  const start = () =>
    createApp({
      settings: readSettings({ ...environment, ...env }),
      db: broken(db),
      verifyToken: (token) => getAuth().verifyIdToken(token),
      readTitle: async (id) => `Title of ${id}`,
      dist,
      ...deps,
    });
  let app = start();

  return {
    projectId,
    db,
    routes: app.routes,
    /** A second start, with nothing remembered. */
    restart: () => void (app = start()),
    request: (path: string, init?: RequestInit) => app.request(path, init),
    async call(method: string, path: string, { as, body }: { as?: Person; body?: unknown } = {}) {
      const response = await app.request(path, {
        method,
        headers: as && { Authorization: `Bearer ${as.token}` },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
      const text = await response.text();
      assert.equal(response.headers.get("Cache-Control"), "no-store", `${method} ${path}`);
      return { status: response.status, body: JSON.parse(text), text, headers: response.headers };
    },
  };
}

export type Person = { token: string; uid: string; name: string; email: string; id: string };

/** Signs in with Google on the Auth emulator, the way the popup does. Always a new address: every test shares its accounts. */
export async function signIn(name: string): Promise<Person> {
  const uid = randomBytes(6).toString("hex");
  const email = `${name.toLowerCase()}-${uid}@example.com`;
  const google = { sub: uid, email, name, email_verified: true };
  const response = await fetch(
    `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithIdp?key=demo`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        postBody: `id_token=${encodeURIComponent(JSON.stringify(google))}&providerId=google.com`,
        requestUri: "http://localhost",
        returnSecureToken: true,
      }),
    },
  );
  const { idToken, localId } = (await response.json()) as { idToken: string; localId: string };
  assert.ok(idToken, "the Auth emulator gave no token");
  return { token: idToken, uid: localId, name, email, id: localId };
}

/** A stored user who is signed in. The ID is a random one, as on users from before 0.9.0. */
export async function member(
  { db }: Library,
  name: string,
  fields: Partial<User> = {},
): Promise<Person> {
  const person = await signIn(name);
  const id = `1700000000000-${person.uid.slice(0, 9)}`;
  await db.doc(`users/${id}`).set({
    id,
    firebase_uid: person.uid,
    name,
    email: person.email,
    status: "approved",
    role: "user",
    allowed_classes: [],
    has_event_access: false,
    created_at: new Date("2026-01-01"),
    updated_at: new Date("2026-01-01"),
    ...fields,
  });
  return { ...person, id };
}

export const adminOf = (library: Library, name = "Ana") => member(library, name, { role: "admin" });

export async function addVideo(
  { db }: Library,
  id: string,
  {
    moves = [],
    ...fields
  }: Partial<Omit<DanceVideo, "moves">> & { moves?: [string, number][] } = {},
) {
  const ref = db.doc(`videos/${id}`);
  const batch = db.batch();
  batch.set(ref, {
    id,
    youtube_video_id: "aqz-KE-bpKQ",
    youtube_title: `Title ${id}`,
    dance_name: "Salsa",
    date: "2026-01-01T00:00:00.000Z",
    video_length: 600,
    class_level: "",
    event: "",
    description: "",
    uploaded_by: "someone",
    created_at: new Date("2026-01-02"),
    updated_at: new Date("2026-01-02"),
    ...fields,
    number_of_moves: moves.length,
  });
  moves.forEach(([name, timestamp], i) =>
    batch.set(ref.collection("moves").doc(`m${i}`), { id: `m${i}`, name, timestamp }),
  );
  await batch.commit();
}

export async function storedMoves({ db }: Library, videoId: string): Promise<string[]> {
  const { docs } = await db.collection(`videos/${videoId}/moves`).get();
  return docs.map((doc) => doc.get("name") as string).sort();
}

/** What the audit log says, oldest first, without the times and IDs. */
export async function auditOf({ db }: Library) {
  const { docs } = await db.collection("audit_logs").orderBy("timestamp").get();
  return docs.map((doc) => {
    const { user_id, user_name, kind, operands } = doc.data();
    return { user_id, user_name, kind, operands };
  });
}

/** Fails like a database that cannot be reached, for the collections named or for all of them. */
export const unreachable =
  (...names: string[]) =>
  (db: Firestore): Firestore => {
    const fail = () =>
      Promise.reject(Object.assign(new Error("14 UNAVAILABLE: secret host"), { code: 14 }));
    const dead = (): unknown =>
      new Proxy(
        { get: fail, create: fail, set: fail, update: fail, id: "x" },
        { get: (target, key) => target[key as keyof typeof target] ?? dead },
      );
    return new Proxy(db, {
      get(target, key) {
        if (key === "collection") {
          return (name: string) =>
            !names.length || names.includes(name) ? dead() : target.collection(name);
        }
        if (key === "runTransaction" && !names.length) return fail;
        const value: unknown = Reflect.get(target, key);
        return typeof value === "function" ? value.bind(target) : value;
      },
    });
  };
