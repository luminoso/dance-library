import { Timestamp, type Firestore, type Transaction } from "firebase-admin/firestore";
import { Hono } from "hono";
import { z } from "zod";
import {
  VIDEO_SORTS,
  type Count,
  type EventsResponse,
  type NewVideoResponse,
  type SuccessResponse,
  type UpdatedVideoResponse,
  type Video,
  type VideoInput,
  type VideoQuery,
  type VideosResponse,
} from "../shared/types.ts";
import type { Log } from "./audit.ts";
import { admin, type SignedIn } from "./auth.ts";
import { fromDoc, type DanceMove, type DanceVideo } from "./firestore.ts";
import { Name, notFound, readBody, readQuery, Refusal } from "./http.ts";
import { transformVideo } from "./transformers.ts";
import { cached } from "./ttl-cache.ts";
import { diffVideo } from "./video-diff.ts";
import { listEvents, queryVideos } from "./video-query.ts";
import { canRead, type Viewer } from "./visibility.ts";
import { needsTitle } from "./youtube-title.ts";

/** The YouTube title of a video, or "" when there is none to be had. */
export type ReadTitle = (youtubeVideoId: string) => Promise<string>;
export type VideoStore = ReturnType<typeof videoStore>;

/** Every video with its moves, kept in memory (docs/adr/0002). Callers share the copy and must not change it. */
export function videoStore(db: Firestore) {
  const videos = db.collection("videos");
  // Writes clear it, so the time only bounds how long an edit in the Firestore console takes to show.
  const cache = cached(async () => {
    const { docs } = await videos.get();
    return Promise.all(
      docs.map(async (doc) => {
        const moves = await doc.ref.collection("moves").get();
        return { ...fromDoc<DanceVideo>(doc), moves: moves.docs.map(fromDoc<DanceMove>) };
      }),
    );
  }, 15 * 60_000);

  return {
    all: cache.get,

    /** Nothing for a video the viewer may not see, so an answer never confirms that it exists. */
    async read(viewer: Viewer | null, id: string): Promise<Video | undefined> {
      const video = (await cache.get()).find((v) => v.id === id);
      return video && canRead(viewer, video) ? transformVideo(video) : undefined;
    },

    /**
     * One transaction, so a change that fails part way leaves every video as it was.
     * shortcut: Firestore caps a request at 10 MiB, tens of thousands of writes; split it when a school gets near that.
     */
    async change<T>(work: (tx: Transaction) => Promise<T>): Promise<T> {
      try {
        return await db.runTransaction(work);
      } finally {
        cache.clear();
      }
    },
  };
}

const LibraryQuery = z.object({
  generalSearch: z.string().optional(),
  danceType: z.string().optional(),
  move: z.string().optional(),
  context: z
    .string()
    .regex(/^(class|event):./s)
    .optional(),
  scope: z.literal("classes").optional(),
  sortBy: z.enum(VIDEO_SORTS).default("date_desc"),
  page: z.coerce.number().int().min(1).default(1),
  perPage: z.coerce
    .number()
    .int()
    .min(1)
    .default(20)
    .transform((n) => Math.min(n, 100)),
} satisfies Record<keyof VideoQuery, z.ZodType>);

const Category = z
  .string()
  .max(200)
  .transform((name) => (name.trim() ? name : ""))
  .optional();
const EditedVideo = z.object({
  youtubeVideoId: z.string().regex(/^[A-Za-z0-9_-]{11}$/),
  danceName: Name,
  date: z.union([z.iso.date(), z.iso.datetime({ offset: true })]),
  videoLength: z.number().min(0),
  classLevel: Category,
  event: Category,
  description: z.string().max(10_000).optional(),
  moves: z.array(z.object({ name: Name, timestamp: z.number().min(0) })).max(500),
  updatedAt: z.string().optional(),
} satisfies Record<keyof VideoInput, z.ZodType>) satisfies z.ZodType<VideoInput>;
const NewVideo = EditedVideo.extend({ videoLength: z.number().positive() });

const toStored = (input: VideoInput) => ({
  youtube_video_id: input.youtubeVideoId,
  dance_name: input.danceName,
  date: input.date,
  video_length: input.videoLength,
  number_of_moves: input.moves.length,
  class_level: input.classLevel ?? "",
  event: input.event ?? "",
  description: input.description ?? "",
});

const isNew = (used: Count[], name: string | undefined): name is string =>
  Boolean(name) && !used.some((count) => count.name === name);

export function videoRoutes(db: Firestore, store: VideoStore, readTitle: ReadTitle, log: Log) {
  const videos = db.collection("videos");

  function addMoves(tx: Transaction, videoId: string, input: VideoInput["moves"]): DanceMove[] {
    return input.map(({ name, timestamp }) => {
      const ref = videos.doc(videoId).collection("moves").doc();
      const move = { id: ref.id, name, timestamp };
      tx.create(ref, move);
      return move;
    });
  }

  return new Hono<SignedIn>()
    .get("/", async (c) => {
      const { page, perPage, ...filter } = readQuery(c, LibraryQuery);
      const found = queryVideos(await store.all(), c.get("user"), filter, page, perPage);
      const answer: VideosResponse = {
        paginatedVideos: { data: found.videos.map(transformVideo), total: found.total },
        filterOptions: found.facets,
      };
      return c.json(answer);
    })
    .get("/taxonomy", async (c) =>
      c.json(queryVideos(await store.all(), c.get("user"), {}, 1, 0).facets),
    )
    .get("/:id", async (c) => {
      const video = await store.read(c.get("user"), c.req.param("id"));
      if (!video) throw notFound("Video");
      return c.json(video);
    })
    .post("/", admin, async (c) => {
      const input = await readBody(c, NewVideo);
      const user = c.get("user");
      const { facets } = queryVideos(await store.all(), user, {}, 1, 0);
      const youtube_title = await readTitle(input.youtubeVideoId);
      const now = Timestamp.now();
      const ref = videos.doc();
      const video: DanceVideo = {
        id: ref.id,
        ...toStored(input),
        youtube_title,
        uploaded_by: user.id,
        created_at: now,
        updated_at: now,
      };
      const moves = await store.change(async (tx) => {
        tx.create(ref, video);
        return addMoves(tx, ref.id, input.moves);
      });

      const { danceName, classLevel, event } = input;
      if (isNew(facets.dances, danceName)) {
        await log(user, "addedTag", { tagType: "dance", name: danceName });
      }
      if (isNew(facets.classLevels, classLevel)) {
        await log(user, "addedCategory", { categoryType: "class", name: classLevel });
      }
      if (isNew(facets.events, event)) {
        await log(user, "addedCategory", { categoryType: "event", name: event });
      }
      const taught = facets.moves.filter(({ dance }) => dance === danceName);
      for (const name of new Set(input.moves.map((move) => move.name))) {
        if (isNew(taught, name)) await log(user, "addedTag", { tagType: "move", name });
      }
      await log(user, "uploadedVideo", { danceName });
      const answer: NewVideoResponse = { newVideo: transformVideo({ ...video, moves }) };
      return c.json(answer);
    })
    .put("/:id", admin, async (c) => {
      const input = await readBody(c, EditedVideo);
      const known = (await store.all()).find(({ id }) => id === c.req.param("id"));
      if (!known) throw notFound("Video");
      const { youtubeVideoId } = input;
      const title = needsTitle(known, youtubeVideoId) && {
        youtube_title: await readTitle(youtubeVideoId),
      };

      const { before, after } = await store.change(async (tx) => {
        const ref = videos.doc(known.id);
        const [doc, old] = await Promise.all([tx.get(ref), tx.get(ref.collection("moves"))]);
        if (!doc.exists) throw notFound("Video");
        const stored = fromDoc<DanceVideo>(doc);
        const { updatedAt } = input;
        if (updatedAt !== undefined && updatedAt !== transformVideo(stored).updatedAt) {
          throw new Refusal(409, "changed", "The video changed since this edit started");
        }
        const changes = { ...toStored(input), ...title, updated_at: Timestamp.now() };
        tx.update(ref, changes);
        old.docs.forEach((move) => tx.delete(move.ref));
        return {
          before: { ...stored, moves: old.docs.map(fromDoc<DanceMove>) },
          after: { ...stored, ...changes, moves: addMoves(tx, known.id, input.moves) },
        };
      });
      await log(c.get("user"), "updatedVideo", {
        danceName: input.danceName,
        changes: diffVideo(before, after),
      });
      return c.json({ updatedVideo: transformVideo(after) } satisfies UpdatedVideoResponse);
    })
    .delete("/:id", admin, async (c) => {
      const known = (await store.all()).find(({ id }) => id === c.req.param("id"));
      if (!known) throw notFound("Video");
      await store.change(async (tx) => {
        const ref = videos.doc(known.id);
        const [doc, moves] = await Promise.all([tx.get(ref), tx.get(ref.collection("moves"))]);
        if (!doc.exists) throw notFound("Video");
        for (const { ref: found } of [...moves.docs, doc]) tx.delete(found);
      });
      await log(c.get("user"), "deletedVideo", { danceName: known.dance_name });
      return c.json({ success: true } satisfies SuccessResponse);
    });
}

export const eventRoutes = (store: VideoStore) =>
  new Hono<SignedIn>().get("/", async (c) =>
    c.json({ events: listEvents(await store.all(), c.get("user")) } satisfies EventsResponse),
  );
