import type { Status, User } from "../../shared/types.ts";
import { fold } from "../../shared/fold.ts";

export type UserSort = { key: "name" | "email" | "status" | "joined"; ascending: boolean };
export type UserFilter = {
  status: Status | "all";
  search: string;
  /** `all`, `admin`, `events` or `class:<class level>`. */
  access: string;
};

const STATUS_ORDER: Status[] = ["pending", "approved", "rejected"];

const compare = (a: User, b: User, key: UserSort["key"], language: string): number => {
  if (key === "status") return STATUS_ORDER.indexOf(a.status) - STATUS_ORDER.indexOf(b.status);
  if (key === "joined") return a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : 0;
  return a[key].localeCompare(b[key], language);
};

const hasAccess = (user: User, access: string): boolean => {
  if (access === "all") return true;
  if (access === "admin") return user.role === "admin";
  if (access === "events") return user.hasEventAccess;
  return user.allowedClasses.includes(access.slice("class:".length));
};

/** The users a filter leaves, sorted; equal ones go by name. */
export function listUsers(
  users: User[],
  filter: UserFilter,
  sort: UserSort,
  language: string,
): User[] {
  const search = fold(filter.search.trim());
  return users
    .filter(
      (user) =>
        (filter.status === "all" || user.status === filter.status) &&
        (fold(user.name).includes(search) || fold(user.email).includes(search)) &&
        hasAccess(user, filter.access),
    )
    .sort(
      (a, b) =>
        (sort.ascending ? 1 : -1) * compare(a, b, sort.key, language) ||
        compare(a, b, "name", language),
    );
}
