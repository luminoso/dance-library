import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import test from "node:test";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";

test("the demo data is whole, and a second run leaves it the same", async () => {
  execFileSync(process.execPath, ["scripts/seed-demo.ts"]);
  execFileSync(process.execPath, ["scripts/seed-demo.ts"]);

  initializeApp({ projectId: process.env.GCLOUD_PROJECT });
  const db = getFirestore();

  const ana = await getAuth().getUserByEmail("ana@example.com");
  const stored = await db.doc(`users/${ana.uid}`).get();
  assert.equal(stored.get("firebase_uid"), ana.uid);
  assert.equal(stored.get("role"), "admin");

  const videos = await db.collection("videos").get();
  assert.equal(videos.size, 48);
  for (const video of videos.docs) {
    const moves = await video.ref.collection("moves").get();
    assert.equal(video.get("number_of_moves"), moves.size);
    assert.ok(moves.docs.every((move) => move.get("timestamp") < video.get("video_length")));
  }

  // The numbers of the days and those of the people are of the same visits.
  const days = await db.collection("daily_stats").get();
  const people = await db.collection("users").get();
  const sum = ({ docs }: typeof days, field: string) =>
    docs.reduce((total, doc) => total + (doc.get(field) ?? 0), 0);
  assert.ok(sum(days, "views") > 0);
  assert.equal(sum(people, "view_count"), sum(days, "views"));
  assert.equal(sum(people, "visit_count"), sum(days, "visits"));
});
