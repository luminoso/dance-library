import type { AuditEvent } from "../../shared/types.ts";
import { fold } from "../../shared/fold.ts";

type Translate = (key: string, options?: Record<string, string | number>) => string;

export type AuditGroup = "videos" | "tags" | "categories" | "users" | "sessions";

export const AUDIT_GROUPS: Record<AuditGroup, string[]> = {
  videos: ["uploadedVideo", "updatedVideo", "deletedVideo"],
  tags: ["addedTag", "renamedTag", "mergedTag", "deletedTag"],
  categories: ["addedCategory", "renamedCategory", "mergedCategory", "deletedCategory"],
  users: [
    "newUser",
    "approvedUser",
    "rejectedUser",
    "promotedUser",
    "demotedUser",
    "updatedUserAccess",
    "deletedRejectedUsers",
  ],
  sessions: ["loggedOut"],
};

export function auditGroup(entry: AuditEvent): AuditGroup | "other" {
  const groups = Object.keys(AUDIT_GROUPS) as AuditGroup[];
  return groups.find((group) => entry.kind && AUDIT_GROUPS[group].includes(entry.kind)) ?? "other";
}

export const EMPTY_AUDIT_FILTERS = { search: "", who: "", type: "", from: "", to: "" };
export type AuditFilters = typeof EMPTY_AUDIT_FILTERS;

const localDay = (day: string, offset = 0): number => {
  const date = new Date(`${day}T00:00`);
  date.setDate(date.getDate() + offset);
  return date.getTime();
};

/** From and To are inclusive local days; the search covers the rendered text and the user name. */
export function auditMatcher(filters: AuditFilters): (entry: AuditEvent, text: string) => boolean {
  const search = fold(filters.search.trim());
  const from = filters.from ? localDay(filters.from) : -Infinity;
  const toExclusive = filters.to ? localDay(filters.to, 1) : Infinity;
  return (entry, text) => {
    const time = new Date(entry.timestamp).getTime();
    return (
      (!search || fold(text).includes(search) || fold(entry.userName).includes(search)) &&
      (!filters.who || entry.userName === filters.who) &&
      (!filters.type || auditGroup(entry) === filters.type) &&
      time >= from &&
      time < toExclusive
    );
  };
}

export function renderAuditChanges(entry: AuditEvent, t: Translate): string[] {
  const changes = (entry.operands?.changes || []) as { field: string; from: string; to: string }[];
  return changes.map((change) =>
    t("auditLog.change", {
      field: t(`auditLog.fields.${change.field}`),
      from: change.from || t("auditLog.none"),
      to: change.to || t("auditLog.none"),
    }),
  );
}

export function renderAuditEvent(entry: AuditEvent, t: Translate): string {
  if (!entry.kind) return entry.action || "";

  const operands = entry.operands || {};
  const params: Record<string, string | number> = {};

  for (const [name, value] of Object.entries(operands)) {
    if (name === "changes") continue;
    if (name === "affectedUnit") params[name] = t(`auditLog.units.${value}`);
    else if (name === "tagType") params[name] = t(`auditLog.tagTypes.${value}`);
    else if (name === "categoryType") params[name] = t(`auditLog.categoryTypes.${value}`);
    else if (name === "fromStatus") params[name] = t(`manageUsers.status.${value}`);
    else if (typeof value === "boolean") params[name] = t(`auditLog.yesNo.${value}`);
    else if (Array.isArray(value)) params[name] = value.join(", ") || t("auditLog.none");
    else params[name] = value == null ? t("auditLog.none") : String(value);
  }

  const key = `auditLog.${entry.kind}`;
  let text = t(key, params);
  if (text === key) return `${entry.kind} ${JSON.stringify(operands)}`;
  // Only on events from before 0.10, when access to events was a setting of each user.
  if (params.hasEventAccess) {
    text += ` ${t("auditLog.eventAccess", { hasEventAccess: params.hasEventAccess })}`;
  }
  if (params.dance) text += ` ${t("auditLog.inDance", { dance: params.dance })}`;

  const changes = renderAuditChanges(entry, t);
  if (changes.length === 0) return text;

  return `${text} ${t("auditLog.changes_prefix")} ${changes.join("; ")}`;
}
