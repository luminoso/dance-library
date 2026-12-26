import {
  Timestamp,
  type DocumentReference,
  type Firestore,
  type Transaction,
} from "firebase-admin/firestore";
import { Hono } from "hono";
import { z } from "zod";
import type {
  AffectedResponse,
  CategoryType,
  MergeCategory,
  MergeTag,
  RenameCategory,
  RenameTag,
  TagType,
} from "../shared/types.ts";
import type { Log } from "./audit.ts";
import type { SignedIn } from "./auth.ts";
import { Name, parse, readBody, Refusal } from "./http.ts";
import type { VideoStore } from "./videos.ts";
import { becomePublic, replaceClassLevel } from "./visibility.ts";

const TagTypeName = z.enum(["dance", "move"]);
const CategoryTypeName = z.enum(["class", "event"]);
const Tag = { tagType: TagTypeName, dance: z.string().trim().optional() };
const Category = { categoryType: CategoryTypeName };
const Rename = { oldName: Name, newName: Name };
const Merge = { sourceName: Name, targetName: Name };

/** Only a move is limited by its dance. An empty one must not widen the change to every dance. */
const danceFits = ({ tagType, dance }: { tagType: TagType; dance?: string }) =>
  tagType === "dance" || dance === undefined || Name.safeParse(dance).success;
const badDance = { path: ["dance"], message: "Invalid name" };

const RenameTagBody = z
  .object({ ...Tag, ...Rename })
  .refine(danceFits, badDance) satisfies z.ZodType<RenameTag>;
const MergeTagBody = z
  .object({ ...Tag, ...Merge })
  .refine(danceFits, badDance) satisfies z.ZodType<MergeTag>;
const RenameCategoryBody = z.object({
  ...Category,
  ...Rename,
}) satisfies z.ZodType<RenameCategory>;
const MergeCategoryBody = z.object({ ...Category, ...Merge }) satisfies z.ZodType<MergeCategory>;
const DeleteTag = z.object({ ...Tag, name: Name }).refine(danceFits, badDance);
const DeleteCategory = z.object({ categoryType: CategoryTypeName, name: Name });

export function manageRoutes(db: Firestore, store: VideoStore, log: Log) {
  const videos = db.collection("videos");
  const touch = (tx: Transaction, ref: DocumentReference, changes: Record<string, unknown> = {}) =>
    tx.update(ref, { ...changes, updated_at: Timestamp.now() });

  /** Asked per video, because a collection group query needs an index this project does not deploy. */
  async function findMove(tx: Transaction, name: string, dance: string | undefined) {
    const { docs } = await tx.get(dance ? videos.where("dance_name", "==", dance) : videos);
    const found = await Promise.all(
      docs.map(async ({ ref }) => ({
        ref,
        moves: (await tx.get(ref.collection("moves").where("name", "==", name))).docs,
      })),
    );
    return found.filter(({ moves }) => moves.length > 0);
  }

  const renameTag = (type: TagType, from: string, to: string, dance: string | undefined) =>
    store.change(async (tx) => {
      if (type === "dance") {
        const { docs } = await tx.get(videos.where("dance_name", "==", from));
        docs.forEach(({ ref }) => touch(tx, ref, { dance_name: to }));
        return docs.length;
      }
      const found = await findMove(tx, from, dance);
      for (const { ref, moves } of found) {
        moves.forEach((move) => tx.update(move.ref, { name: to }));
        touch(tx, ref);
      }
      return found.reduce((count, { moves }) => count + moves.length, 0);
    });

  /** A dance takes its videos with it, a move leaves them. */
  const deleteTag = (type: TagType, name: string, dance: string | undefined) =>
    store.change(async (tx) => {
      if (type === "dance") {
        const { docs } = await tx.get(videos.where("dance_name", "==", name));
        const moves = await Promise.all(docs.map(({ ref }) => tx.get(ref.collection("moves"))));
        for (const { ref } of [...moves.flatMap((found) => found.docs), ...docs]) tx.delete(ref);
        return docs.length;
      }
      const found = await findMove(tx, name, dance);
      const totals = await Promise.all(
        found.map(async ({ ref }) => (await tx.get(ref.collection("moves"))).size),
      );
      found.forEach(({ ref, moves }, i) => {
        moves.forEach((move) => tx.delete(move.ref));
        touch(tx, ref, { number_of_moves: totals[i]! - moves.length });
      });
      return found.reduce((count, { moves }) => count + moves.length, 0);
    });

  /** An empty `to` deletes. A class level is also a name in each user's access, so both change in one write. */
  const replaceCategory = (type: CategoryType, from: string, to: string, makePublic = false) =>
    store.change(async (tx) => {
      const field = type === "class" ? "class_level" : "event";
      const { docs } = await tx.get(videos.where(field, "==", from));
      const allowed =
        type === "class"
          ? await tx.get(db.collection("users").where("allowed_classes", "array-contains", from))
          : { docs: [] };

      const opened = becomePublic(
        docs.map((doc) => doc.data()),
        field,
        to,
      ).length;
      if (opened && !makePublic) {
        const message = "Deleting this category would make videos public";
        throw new Refusal(409, "would_publish", message, opened);
      }

      docs.forEach(({ ref }) => touch(tx, ref, { [field]: to }));
      allowed.docs.forEach((user) =>
        touch(tx, user.ref, {
          allowed_classes: replaceClassLevel(user.get("allowed_classes"), from, to),
        }),
      );
      return docs.length;
    });

  const tagChange = (tagType: TagType, affectedCount: number, dance: string | undefined) =>
    tagType === "dance"
      ? ({ tagType, affectedCount, affectedUnit: "videos" } as const)
      : ({ tagType, affectedCount, affectedUnit: "moves", ...(dance && { dance }) } as const);

  return new Hono<SignedIn>()
    .put("/tags/rename", async (c) => {
      const { tagType, oldName, newName, dance } = await readBody(c, RenameTagBody);
      const affectedCount = await renameTag(tagType, oldName, newName, dance);
      await log(c.get("user"), "renamedTag", {
        ...tagChange(tagType, affectedCount, dance),
        oldName,
        newName,
      });
      return c.json({ affectedCount } satisfies AffectedResponse);
    })
    .post("/tags/merge", async (c) => {
      const { tagType, sourceName, targetName, dance } = await readBody(c, MergeTagBody);
      const affectedCount = await renameTag(tagType, sourceName, targetName, dance);
      await log(c.get("user"), "mergedTag", {
        ...tagChange(tagType, affectedCount, dance),
        sourceName,
        targetName,
      });
      return c.json({ affectedCount } satisfies AffectedResponse);
    })
    .delete("/tags/:tagType/:name", async (c) => {
      // Not readQuery, which would drop an empty dance.
      const input = { ...c.req.param(), dance: c.req.query("dance") };
      const { tagType, name, dance } = parse(DeleteTag, input);
      const affectedCount = await deleteTag(tagType, name, dance);
      await log(c.get("user"), "deletedTag", {
        ...tagChange(tagType, affectedCount, dance),
        tagName: name,
      });
      return c.json({ affectedCount } satisfies AffectedResponse);
    })
    .put("/categories/rename", async (c) => {
      const { categoryType, oldName, newName } = await readBody(c, RenameCategoryBody);
      const affectedCount = await replaceCategory(categoryType, oldName, newName);
      const change = { categoryType, affectedCount, affectedUnit: "videos" as const };
      await log(c.get("user"), "renamedCategory", { ...change, oldName, newName });
      return c.json({ affectedCount } satisfies AffectedResponse);
    })
    .post("/categories/merge", async (c) => {
      const { categoryType, sourceName, targetName } = await readBody(c, MergeCategoryBody);
      const affectedCount = await replaceCategory(categoryType, sourceName, targetName);
      const change = { categoryType, affectedCount, affectedUnit: "videos" as const };
      await log(c.get("user"), "mergedCategory", { ...change, sourceName, targetName });
      return c.json({ affectedCount } satisfies AffectedResponse);
    })
    .delete("/categories/:categoryType/:name", async (c) => {
      const { categoryType, name } = parse(DeleteCategory, c.req.param());
      const makePublic = c.req.query("makePublic") === "true";
      const affectedCount = await replaceCategory(categoryType, name, "", makePublic);
      const change = { categoryType, affectedCount, affectedUnit: "videos" as const };
      await log(c.get("user"), "deletedCategory", { ...change, tagName: name });
      return c.json({ affectedCount } satisfies AffectedResponse);
    });
}
