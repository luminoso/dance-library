import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { Hono } from "hono";
import { z } from "zod";
import type {
  DeletedResponse,
  Page,
  UpdatedUserResponse,
  User as WireUser,
} from "../shared/types.ts";
import type { Log } from "./audit.ts";
import { approvedAdmins, type SignedIn } from "./auth.ts";
import { fromDoc, type User } from "./firestore.ts";
import { Name, notFound, readBody, readQuery, Refusal } from "./http.ts";
import { transformUser } from "./transformers.ts";

const UsersQuery = z.object({
  status: z.enum(["all", "pending", "approved", "rejected"]).default("all"),
});
const Access = z.object({ allowedClasses: z.array(Name), hasEventAccess: z.boolean() });
/** Firestore answers other IDs with an error instead of nothing. */
const DocId = /^(?!\.\.?$|__.*__$)[^/]{1,500}$/s;

const isAdmin = ({ role, status }: User) => role === "admin" && status === "approved";

export function userRoutes(db: Firestore, log: Log) {
  const users = db.collection("users");

  async function change(id: string, fields: Partial<User>) {
    if (!DocId.test(id)) throw notFound("User");
    return db.runTransaction(async (tx) => {
      const doc = await tx.get(users.doc(id));
      if (!doc.exists) throw notFound("User");
      const before = fromDoc<User>(doc);

      if (isAdmin(before) && !isAdmin({ ...before, ...fields })) {
        const admins = await tx.get(approvedAdmins(db));
        if (admins.size < 2) throw new Refusal(409, "last_admin", "This is the last admin");
      }

      const changes = { ...fields, updated_at: Timestamp.now() };
      tx.update(doc.ref, changes);
      return { before, after: { ...before, ...changes } };
    });
  }
  const answer = (user: User): UpdatedUserResponse => ({ updatedUser: transformUser(user) });
  const refuseSelf = (id: string, actor: User) => {
    if (id === actor.id) throw new Refusal(400, "self_change", "Another admin has to do this");
  };

  return new Hono<SignedIn>()
    .get("/", async (c) => {
      const { status } = readQuery(c, UsersQuery);
      const { docs } = await users.get();
      const data = docs
        .map((doc) => transformUser(fromDoc<User>(doc)))
        .filter((user) => status === "all" || user.status === status)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      return c.json({ data, total: data.length } satisfies Page<WireUser>);
    })
    .put("/:id/approve", async (c) => {
      const { before, after } = await change(c.req.param("id"), { status: "approved" });
      const { name: userName, email, status: fromStatus } = before;
      await log(c.get("user"), "approvedUser", { userName, email, fromStatus });
      return c.json(answer(after));
    })
    .put("/:id/reject", async (c) => {
      const id = c.req.param("id");
      refuseSelf(id, c.get("user"));
      const { after } = await change(id, { status: "rejected" });
      await log(c.get("user"), "rejectedUser", { userName: after.name, email: after.email });
      return c.json(answer(after));
    })
    .put("/:id/promote", async (c) => {
      const { after } = await change(c.req.param("id"), { role: "admin" });
      await log(c.get("user"), "promotedUser", { userName: after.name });
      return c.json(answer(after));
    })
    .put("/:id/demote", async (c) => {
      const id = c.req.param("id");
      refuseSelf(id, c.get("user"));
      const { after } = await change(id, { role: "user" });
      await log(c.get("user"), "demotedUser", { userName: after.name });
      return c.json(answer(after));
    })
    .put("/:id/access", async (c) => {
      const access = await readBody(c, Access);
      const { after } = await change(c.req.param("id"), {
        allowed_classes: access.allowedClasses,
        has_event_access: access.hasEventAccess,
      });
      await log(c.get("user"), "updatedUserAccess", { userName: after.name, ...access });
      return c.json(answer(after));
    })
    .delete("/rejected", async (c) => {
      // In a transaction, so a user approved in the meantime stays.
      const deletedCount = await db.runTransaction(async (tx) => {
        const rejected = await tx.get(users.where("status", "==", "rejected"));
        rejected.docs.forEach((doc) => tx.delete(doc.ref));
        return rejected.size;
      });
      if (deletedCount) await log(c.get("user"), "deletedRejectedUsers", { count: deletedCount });
      return c.json({ deletedCount } satisfies DeletedResponse);
    });
}
