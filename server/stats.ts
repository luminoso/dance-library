import { FieldValue, type Firestore } from "firebase-admin/firestore";
import { Hono } from "hono";
import { createMiddleware } from "hono/factory";
import { z } from "zod";
import {
  STATS_PERIODS,
  type StatsPeriod,
  type StatsResponse,
  type SuccessResponse,
  type ViewInput,
} from "../shared/types.ts";
import type { SignedIn } from "./auth.ts";
import { fromDoc, type DailyStats, type DanceVideo, type User } from "./firestore.ts";
import { notFound, readBody, readQuery, Refusal, within } from "./http.ts";
import type { VideoStore } from "./videos.ts";

const TOP = 10;
/** The UTC day of a moment, as YYYY-MM-DD. */
const dayOf = (time: number): string => new Date(time).toISOString().slice(0, 10);

/** Every day or month of a period, oldest first: YYYY-MM-DD for 30 days, YYYY-MM for the longer ones. */
export function bucketsOf(period: StatsPeriod, today: string, since = today): string[] {
  const [year, month, day] = today.split("-").map(Number) as [number, number, number];
  if (period === "30d") {
    return Array.from({ length: 30 }, (_, i) => dayOf(Date.UTC(year, month - 1, day - 29 + i)));
  }
  const [firstYear, firstMonth] = since.split("-").map(Number) as [number, number];
  const length = period === "12m" ? 12 : (year - firstYear) * 12 + month - firstMonth + 1;
  return Array.from({ length }, (_, i) => dayOf(Date.UTC(year, month - length + i, 1)).slice(0, 7));
}

const sum = (numbers: (number | undefined)[]) => numbers.reduce<number>((a, b) => a + (b ?? 0), 0);

/** `buckets` come from bucketsOf, and `days` start with the first of them. */
export function summarize(
  buckets: string[],
  days: DailyStats[],
  users: User[],
  videos: DanceVideo[],
): Omit<StatsResponse, "since"> {
  const byBucket = Map.groupBy(days, ({ day }) => day.slice(0, buckets[0]!.length));
  const views = new Map<string, number>();
  for (const day of days) {
    for (const [id, count] of Object.entries(day.videos ?? {})) {
      views.set(id, (views.get(id) ?? 0) + count);
    }
  }
  const watched = videos
    .filter(({ id }) => views.has(id))
    .map(({ id, youtube_title, dance_name, event }) => ({
      id,
      name: youtube_title || dance_name,
      event,
      count: views.get(id)!,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  // Upper and lower case are the same event, as in the library.
  const byEvent = Map.groupBy(
    watched.filter(({ event }) => event),
    ({ event }) => event!.toLowerCase(),
  );
  const visitors = users.filter(
    ({ status, role, last_visit_day }) =>
      status === "approved" && role !== "admin" && last_visit_day,
  );

  return {
    totals: {
      views: sum(days.map((day) => day.views)),
      visits: sum(days.map((day) => day.visits)),
      activePeople: visitors.filter(({ last_visit_day }) => last_visit_day! >= buckets[0]!).length,
    },
    buckets: buckets.map((start) => {
      const found = byBucket.get(start) ?? [];
      return {
        start,
        views: sum(found.map((day) => day.views)),
        visits: sum(found.map((day) => day.visits)),
      };
    }),
    videos: watched.slice(0, TOP).map(({ id, name, count }) => ({ id, name, count })),
    events: Array.from(byEvent.values(), (group) => ({
      name: group[0]!.event!,
      count: sum(group.map(({ count }) => count)),
    }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name))
      .slice(0, TOP),
    people: visitors
      .map(({ id, name, view_count = 0, visit_count = 0, last_visit_day }) => ({
        id,
        name,
        views: view_count,
        visits: visit_count,
        lastVisit: last_visit_day!,
      }))
      .sort(
        (a, b) =>
          b.views - a.views || b.visits - a.visits || b.lastVisit.localeCompare(a.lastVisit),
      )
      .slice(0, TOP),
  };
}

const ViewBody = z.object({ videoId: z.string() }) satisfies z.ZodType<ViewInput>;
const StatsQuery = z.object({ period: z.enum(STATS_PERIODS).default("30d") });

/**
 * Counts views and visits (docs/adr/0009). Which videos a person watched is never stored or logged: errors from
 * Firestore can name the user, so only their code goes any further.
 */
export function statistics(db: Firestore, store: VideoStore, now = Date.now) {
  const daily = db.collection("daily_stats");
  const users = db.collection("users");

  // Of today only, so nobody counts twice in a day. A restart forgets it, and then a second device can.
  let countedDay = "";
  let counted = new Set<string>();

  /** A visit, or with a video a view of it. */
  async function count(user: User, videoId?: string): Promise<void> {
    const day = dayOf(now());
    if (day !== countedDay) [countedDay, counted] = [day, new Set()];
    const today = counted;
    const key = `${user.id}/${videoId ?? ""}`;
    if (today.has(key)) return;
    today.add(key);

    const one = FieldValue.increment(1);
    const batch = db.batch();
    batch.set(
      daily.doc(day),
      videoId ? { day, views: one, videos: { [videoId]: one } } : { day, visits: one },
      { merge: true },
    );
    batch.update(
      users.doc(user.id),
      videoId ? { view_count: one } : { visit_count: one, last_visit_day: day },
    );
    const saved = batch.commit().catch((error: { code?: unknown }) => {
      today.delete(key);
      throw new Refusal(503, "unavailable", `Firestore refused it with code ${error.code}`);
    });
    // A write that is only late stays counted, or the next request would add it again.
    await within(saved);
  }

  const recordVisit = createMiddleware<SignedIn>(async (c, next) => {
    const user = c.get("user");
    if (user.role === "admin" || user.last_visit_day === dayOf(now())) return next();
    const visit = count(user).catch((error: Error) => {
      const message = "A visit was not saved";
      console.error(JSON.stringify({ severity: "ERROR", message, error: error.message }));
    });
    // Awaited, because Cloud Run stops the processor once the answer is out.
    await Promise.all([next(), visit]);
  });

  /** The video is in the body, because addresses end up in the logs of whatever stands in front of the server. */
  const viewRoutes = new Hono<SignedIn>().post("/", async (c) => {
    const { videoId } = await readBody(c, ViewBody);
    const user = c.get("user");
    if (!(await store.read(user, videoId))) throw notFound("Video");
    if (user.role !== "admin") await count(user, videoId);
    return c.json({ success: true } satisfies SuccessResponse);
  });

  // shortcut: "all" reads a document for each day since the start, keep totals by month when that gets slow.
  const statsRoutes = new Hono().get("/", async (c) => {
    const { period } = readQuery(c, StatsQuery);
    const oldest = await daily.orderBy("day").limit(1).get();
    const since = oldest.docs[0]?.get("day") as string | undefined;
    const buckets = bucketsOf(period, dayOf(now()), since);
    const [days, everyone, videos] = await Promise.all([
      daily.where("day", ">=", buckets[0]).get(),
      users.get(),
      store.all(),
    ]);
    const answer: StatsResponse = {
      since,
      ...summarize(
        buckets,
        days.docs.map((doc) => doc.data() as DailyStats),
        everyone.docs.map(fromDoc<User>),
        videos,
      ),
    };
    return c.json(answer);
  });

  return { recordVisit, viewRoutes, statsRoutes };
}
