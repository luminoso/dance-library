import type { Context } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { z } from "zod";
import type { ErrorCode, ErrorResponse } from "../shared/types.ts";

/** An answer other than the one asked for. The message is English, for logs. */
export class Refusal extends HTTPException {
  readonly code: ErrorCode;
  readonly becomesPublic?: number;

  constructor(
    status: ContentfulStatusCode,
    code: ErrorCode,
    message: string,
    becomesPublic?: number,
  ) {
    super(status, { message });
    this.code = code;
    this.becomesPublic = becomesPublic;
  }
}

export const notFound = (what: string) => new Refusal(404, "not_found", `${what} not found`);

/** gRPC statuses that say try again: deadline, quota spent, too much contention, unreachable. */
const PASSING = [4, 8, 10, 14];
const isUnavailable = (error: unknown): boolean =>
  PASSING.includes((error as { code?: unknown }).code as number);

/** The SDK itself gives up after 45 seconds or more, and nobody waits that long to hear that the library is down. */
export async function within<T>(work: Promise<T>, ms = 8000): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Refusal(503, "unavailable", "No answer in time")), ms);
  });
  try {
    return await Promise.race([work, late]);
  } finally {
    clearTimeout(timer);
  }
}

export function answerError(error: Error, c: Context) {
  const answer = (status: ContentfulStatusCode, body: ErrorResponse) => c.json(body, status);
  if (error instanceof Refusal) {
    const { status, message, code, becomesPublic } = error;
    return answer(status, { message, code, becomesPublic });
  }
  if (error instanceof HTTPException) {
    return answer(error.status, { message: error.message, code: "invalid" });
  }
  if (isUnavailable(error)) {
    return answer(503, { message: "The database cannot be reached", code: "unavailable" });
  }
  return answer(500, { message: "The server failed. Its log has the details", code: "failed" });
}

/**
 * Dance, move, class level and event names, kept exactly as sent. Stored names may have outer spaces, and access
 * matches the exact spelling, so trimming one here would take videos away from students.
 */
export const Name = z.string().max(200).regex(/\S/, "Invalid name");

export function parse<T extends z.ZodType>(schema: T, value: unknown): z.infer<T> {
  const parsed = schema.safeParse(value);
  if (parsed.success) return parsed.data;
  const { path, message } = parsed.error.issues[0]!;
  throw new Refusal(400, "invalid", `${path.join(".") || "request"}: ${message}`);
}

const limit = bodyLimit({
  maxSize: 100_000,
  onError: () => {
    throw new Refusal(413, "invalid", "The body is over 100 kB");
  },
});

/** Called by the route itself, so a stranger is refused before the server reads what they sent. */
export async function readBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  await limit(c, async () => {});
  const text = await c.req.text();
  let json: unknown;
  try {
    json = JSON.parse(text || "{}");
  } catch {
    throw new Refusal(400, "invalid", "The body is not valid JSON");
  }
  return parse(schema, json);
}

/** An empty value counts as left out. */
export const readQuery = <T extends z.ZodType>(c: Context, schema: T): z.infer<T> =>
  parse(schema, Object.fromEntries(Object.entries(c.req.query()).filter(([, value]) => value)));
