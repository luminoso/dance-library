import type { DecodedIdToken } from "firebase-admin/auth";
import { Timestamp, type Firestore } from "firebase-admin/firestore";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import type { LoginResponse, MeResponse, SuccessResponse } from "../shared/types.ts";
import type { Log } from "./audit.ts";
import { fromDoc, type User } from "./firestore.ts";
import { readBody, Refusal, within } from "./http.ts";
import { provesEmail } from "./proves-email.ts";
import { transformUser } from "./transformers.ts";

export type VerifyToken = (idToken: string) => Promise<DecodedIdToken>;

type Token = { Variables: { token: DecodedIdToken } };
type MaybeUser = { Variables: { token: DecodedIdToken; stored: User | undefined } };
/** Behind `approved`, where the user is certain. */
export type SignedIn = { Variables: { user: User } };

/**
 * firebase-admin gives a token it refuses and a key service it cannot reach the same code. Only a refusal
 * names the token. The Auth emulator is asked about each token, and has its own code for being out of reach.
 */
export const keysUnreachable = (error: unknown): boolean => {
  const { code, message } = error as { code?: unknown; message?: string };
  if (code === "app/network-error" || code === "app/network-timeout") return true;
  return code === "auth/argument-error" && !message?.includes("ID token");
};

/** Sign-in checks, each one a step that the next relies on: verified, known, approved, admin. */
export function guards(db: Firestore, verifyToken: VerifyToken) {
  const verified = createMiddleware<Token>(async (c, next) => {
    const idToken = /^Bearer (.+)$/i.exec(c.req.header("authorization") ?? "")?.[1];
    if (!idToken) throw new Refusal(401, "signed_out", "No token");
    const token = await within(
      verifyToken(idToken).catch((error: unknown) => {
        if (keysUnreachable(error)) {
          console.error(error);
          throw new Refusal(503, "unavailable", "The keys for sign-in tokens cannot be read");
        }
        throw new Refusal(401, "signed_out", "The token was refused");
      }),
    );
    c.set("token", token);
    await next();
  });

  const known = createMiddleware<MaybeUser>(async (c, next) => {
    const { docs } = await within(
      db.collection("users").where("firebase_uid", "==", c.get("token").uid).limit(1).get(),
    );
    c.set("stored", docs[0] && fromDoc<User>(docs[0]));
    await next();
  });

  const approved = createMiddleware<MaybeUser & SignedIn>(async (c, next) => {
    const user = c.get("stored");
    if (user?.status !== "approved") {
      throw new Refusal(403, "not_approved", "The account is not approved");
    }
    c.set("user", user);
    await next();
  });

  return { verified, known, approved };
}

export const admin = createMiddleware<SignedIn>(async (c, next) => {
  if (c.get("user").role !== "admin") throw new Refusal(403, "not_admin", "Admins only");
  await next();
});

const WINDOW_MS = 60_000;
const CALLS = 30;

/** One count for each uid, started over every minute. In memory, because there is one instance (docs/adr/0002). */
function rateLimit() {
  const calls = new Map<string, number>();
  let ends = 0;
  return createMiddleware<Token>(async (c, next) => {
    const now = Date.now();
    if (now >= ends) {
      calls.clear();
      ends = now + WINDOW_MS;
    }
    const { uid } = c.get("token");
    const count = (calls.get(uid) ?? 0) + 1;
    calls.set(uid, count);
    if (count > CALLS) {
      c.header("Retry-After", String(Math.ceil((ends - now) / 1000)));
      throw new Refusal(429, "rate_limited", "Too many sign-ins in a minute");
    }
    await next();
  });
}

const Login = z.object({ name: z.string().trim().max(200).optional() });

const FIRESTORE_ALREADY_EXISTS = 6;

export function sessionRoutes(
  db: Firestore,
  { verified, known }: ReturnType<typeof guards>,
  log: Log,
  adminEmail: string,
) {
  const users = db.collection("users");

  async function change(user: User, fields: Partial<User>): Promise<User> {
    const changes = { ...fields, updated_at: Timestamp.now() };
    await users.doc(user.id).update(changes);
    return { ...user, ...changes };
  }

  /** The uid is the document ID and `create` refuses a second one, so two first sign-ins make one user. */
  async function register(token: DecodedIdToken, email: string, name: string) {
    const now = Timestamp.now();
    const user: User = {
      id: token.uid,
      firebase_uid: token.uid,
      name,
      email,
      status: "pending",
      role: "user",
      allowed_classes: [],
      has_event_access: false,
      created_at: now,
      updated_at: now,
    };
    const ref = users.doc(user.id);
    try {
      await ref.create(user);
    } catch (error) {
      if ((error as { code?: unknown }).code !== FIRESTORE_ALREADY_EXISTS) throw error;
      return { user: fromDoc<User>(await ref.get()), created: false };
    }
    await log(user, "newUser", { userName: user.name, email: user.email });
    return { user, created: true };
  }

  async function signIn(token: DecodedIdToken, stored: User | undefined, name?: string) {
    if (stored) return { user: stored, created: false };
    const { email } = token;
    if (!email) throw new Refusal(403, "email_not_verified", "The token has no email address");

    const { docs } = await users.where("email", "==", email).limit(1).get();
    if (!docs[0]) return register(token, email, name || token.name || "Unknown");
    if (!provesEmail(token)) {
      throw new Refusal(403, "email_not_verified", "The address belongs to another account");
    }
    // Nobody is stored under this uid, so the one saved with the address is out of date.
    const user = await change(fromDoc<User>(docs[0]), { firebase_uid: token.uid });
    return { user, created: false };
  }

  async function isFirstAdmin(token: DecodedIdToken): Promise<boolean> {
    if (!adminEmail || token.email?.toLowerCase() !== adminEmail || !provesEmail(token)) {
      return false;
    }
    return (await approvedAdmins(db).limit(1).get()).empty;
  }

  const limited = rateLimit();

  return new Hono()
    .post("/login", verified, limited, known, async (c) => {
      const { name } = await readBody(c, Login);
      const token = c.get("token");
      const { user, created } = await signIn(token, c.get("stored"), name);
      if (await isFirstAdmin(token)) {
        const first = await change(user, { status: "approved", role: "admin" });
        await log(first, "promotedUser", { userName: first.name });
        const answer: LoginResponse = { user: transformUser(first), status: "approved" };
        return c.json(answer);
      }
      const answer: LoginResponse = {
        user: transformUser(user),
        status: created ? "new_pending" : user.status,
      };
      return c.json(answer);
    })
    .post("/logout", verified, limited, known, async (c) => {
      const user = c.get("stored");
      if (!user) throw new Refusal(401, "signed_out", "No such user");
      if (user.status === "approved") await log(user, "loggedOut", { userName: user.name });
      return c.json({ success: true } satisfies SuccessResponse);
    })
    .get("/me", verified, known, (c) => {
      const user = c.get("stored");
      if (!user) throw new Refusal(401, "signed_out", "No such user");
      return c.json({ user: transformUser(user) } satisfies MeResponse);
    });
}

export const approvedAdmins = (db: Firestore) =>
  db.collection("users").where("role", "==", "admin").where("status", "==", "approved");
