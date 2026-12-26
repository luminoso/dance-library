import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { Hono } from "hono";
import { z } from "zod";
import type { AuditEvent, AuditKind, AuditOperands, Page } from "../shared/types.ts";
import { fromDoc, type AuditLogEntry, type User } from "./firestore.ts";
import { readQuery, within } from "./http.ts";
import { transformAuditEntry } from "./transformers.ts";

export type Log = <K extends AuditKind>(
  actor: User,
  kind: K,
  operands: AuditOperands[K],
) => Promise<void>;

/** The change it describes is already saved, so a failure here is logged and goes no further. */
export function auditLog(db: Firestore): Log {
  return async (actor, kind, operands) => {
    const ref = db.collection("audit_logs").doc();
    const entry = {
      id: ref.id,
      timestamp: FieldValue.serverTimestamp(),
      user_id: actor.id,
      user_name: actor.name,
      kind,
      operands,
    };
    try {
      await within(ref.create(entry));
    } catch (error) {
      const message = `Audit event ${kind} was not saved`;
      console.error(
        JSON.stringify({ severity: "ERROR", message, error: (error as Error).stack ?? error }),
      );
    }
  };
}

const AuditQuery = z.object({
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce
    .number()
    .int()
    .min(1)
    .default(50)
    .transform((n) => Math.min(n, 1000)),
});

export function auditRoutes(db: Firestore) {
  return new Hono().get("/", async (c) => {
    const { page, perPage } = readQuery(c, AuditQuery);
    const newest = db.collection("audit_logs").orderBy("timestamp", "desc");
    const total = (await newest.count().get()).data().count;
    const skip = (page - 1) * perPage;
    const { docs } = skip < total ? await newest.offset(skip).limit(perPage).get() : { docs: [] };
    const data = docs.map((doc) => transformAuditEntry(fromDoc<AuditLogEntry>(doc)));
    return c.json({ data, total } satisfies Page<AuditEvent>);
  });
}
