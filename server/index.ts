import { serve } from "@hono/node-server";
import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { getFirestore } from "firebase-admin/firestore";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.ts";
import { readSettings, type Settings } from "./env.ts";
import { fetchYoutubeTitle } from "./youtube-title.ts";

let settings: Settings;
try {
  settings = readSettings(process.env);
} catch (error) {
  console.error((error as Error).message);
  process.exit(1);
}

// No credential: the SDK finds Application Default Credentials by itself, and tokens need only the project ID.
initializeApp({ projectId: settings.app.firebase.projectId });
const db = getFirestore();
const auth = getAuth();

const app = createApp({
  settings,
  db,
  verifyToken: (idToken) => auth.verifyIdToken(idToken),
  readTitle: fetchYoutubeTitle,
  dist: fileURLToPath(new URL("../dist", import.meta.url)),
});
const server = serve({ fetch: app.fetch, port: settings.port }, () => {
  console.log(`dance-library ${settings.app.version} on port ${settings.port}`);
});

// Only a log line: the site still answers, and says the library cannot be reached.
db.collection("users")
  .limit(1)
  .get()
  .catch((error: Error) => console.error(`Firestore cannot be read: ${error.message}`));

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
