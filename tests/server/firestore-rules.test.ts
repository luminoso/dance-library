import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { adminOf, openLibrary, type Library, type Person } from "./library.ts";

const emulator = `http://${process.env.FIRESTORE_EMULATOR_HOST}`;

/** What Firestore itself answers to the token a browser holds, without the library's server. */
async function asBrowser({ projectId }: Library, person: Person) {
  const users = `${emulator}/v1/projects/${projectId}/databases/(default)/documents/users`;
  const ask = async (path: string, init?: RequestInit) => {
    const headers = { Authorization: `Bearer ${person.token}`, "Content-Type": "application/json" };
    return (await fetch(users + path, { ...init, headers })).status;
  };
  const body = JSON.stringify({ fields: { role: { stringValue: "admin" } } });
  return {
    list: await ask(""),
    read: await ask(`/${person.id}`),
    create: await ask("?documentId=new", { method: "POST", body }),
    update: await ask(`/${person.id}?updateMask.fieldPaths=role`, { method: "PATCH", body }),
    remove: await ask(`/${person.id}`, { method: "DELETE" }),
  };
}

const useRules = async ({ projectId }: Library, content: string) => {
  const response = await fetch(`${emulator}/emulator/v1/projects/${projectId}:securityRules`, {
    method: "PUT",
    body: JSON.stringify({ rules: { files: [{ name: "firestore.rules", content }] } }),
  });
  assert.equal(response.status, 200, await response.text());
};

test("Firestore refuses the token of a signed-in browser, an admin's too", async () => {
  const library = openLibrary();
  const ana = await adminOf(library);
  // Of the project itself, so this is the file that a deploy publishes.
  const { firestore } = JSON.parse(readFileSync("firebase.json", "utf8"));
  const rules = readFileSync(firestore.rules, "utf8");

  await useRules(library, rules);
  const refused = { list: 403, read: 403, create: 403, update: 403, remove: 403 };
  assert.deepEqual(await asBrowser(library, ana), refused);
  // The server still reads.
  assert.equal((await library.call("GET", "/api/users", { as: ana })).body.total, 1);

  // Without the rules the same requests go through, so it is the rules that refuse them.
  await useRules(library, rules.replace("if false", "if request.auth != null"));
  const allowed = { list: 200, read: 200, create: 200, update: 200, remove: 200 };
  assert.deepEqual(await asBrowser(library, ana), allowed);
});
