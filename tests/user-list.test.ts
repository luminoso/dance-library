import assert from "node:assert/strict";
import test from "node:test";
import type { User } from "../shared/types.ts";
import { listUsers, type UserFilter, type UserSort } from "../src/lib/user-list.ts";

const user = (name: string, overrides: Partial<User> = {}): User => ({
  id: name,
  firebaseUid: name,
  name,
  email: `${name.toLowerCase()}@example.com`,
  status: "approved",
  role: "user",
  allowedClasses: [],
  hasEventAccess: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  ...overrides,
});

const users = [
  user("Rui", { allowedClasses: ["Beginner"], createdAt: "2026-02-01T00:00:00.000Z" }),
  user("Inês", { status: "pending", email: "prata@example.com" }),
  user("Ana", { role: "admin" }),
  user("Carla", { hasEventAccess: true, createdAt: "" }),
  user("Marta", { status: "rejected" }),
];
const names = (filter: Partial<UserFilter> = {}, sort: Partial<UserSort> = {}) =>
  listUsers(
    users,
    { status: "all", search: "", access: "all", ...filter },
    { key: "name", ascending: true, ...sort },
    "pt-PT",
  ).map(({ name }) => name);

test("users are found by name or email, whatever the accents", () => {
  assert.deepEqual(names({ search: " ines " }), ["Inês"]);
  assert.deepEqual(names({ search: "PRATA" }), ["Inês"]);
  assert.deepEqual(names({ search: "nobody" }), []);
});

test("status and access narrow the list together", () => {
  assert.deepEqual(names({ status: "pending" }), ["Inês"]);
  assert.deepEqual(names({ access: "admin" }), ["Ana"]);
  assert.deepEqual(names({ access: "events" }), ["Carla"]);
  assert.deepEqual(names({ access: "class:Beginner" }), ["Rui"]);
  assert.deepEqual(names({ access: "class:Beginner", status: "rejected" }), []);
});

test("every order falls back on the name, and a user without a date counts as oldest", () => {
  assert.deepEqual(names({}, { key: "status" }), ["Inês", "Ana", "Carla", "Rui", "Marta"]);
  assert.deepEqual(names({}, { key: "joined" }), ["Carla", "Ana", "Inês", "Marta", "Rui"]);
  assert.deepEqual(names({}, { ascending: false }), ["Rui", "Marta", "Inês", "Carla", "Ana"]);
});
