import pkg from "../package.json" with { type: "json" };
import type { AppConfig } from "../shared/types.ts";

export type Settings = {
  port: number;
  /** What `GET /api/config` answers. */
  app: AppConfig;
  /** Origin of the site, the base of every address in page tags. */
  clientUrl: string;
  /** Address of the picture in link previews of pages that are not a public video. */
  ogImage: string;
  /** Who becomes the first admin, in lower case. Empty when nobody does. */
  adminEmail: string;
};

const REQUIRED = [
  "FIREBASE_PROJECT_ID",
  "FIREBASE_API_KEY",
  "FIREBASE_AUTH_DOMAIN",
  "FIREBASE_APP_ID",
  "CLIENT_URL",
];

export function readSettings(env: Record<string, string | undefined>): Settings {
  const missing = REQUIRED.filter((name) => !env[name]);
  if (missing.length) throw new Error(`Missing settings: ${missing.join(", ")}`);
  const read = (name: string) => env[name] ?? "";

  const url = read("CLIENT_URL");
  const clientUrl = URL.canParse(url) ? new URL(url).origin : "null";
  if (clientUrl === "null") throw new Error("CLIENT_URL must start with https:// or http://");

  // On the Auth emulator anybody can sign in as anybody, so it must never guard real data.
  const projectId = read("FIREBASE_PROJECT_ID");
  const auth = read("FIREBASE_AUTH_EMULATOR_HOST");
  const firestore = read("FIRESTORE_EMULATOR_HOST");
  if ((auth || firestore) && !(auth && firestore && projectId.startsWith("demo-"))) {
    throw new Error(
      "Emulators need FIREBASE_AUTH_EMULATOR_HOST, FIRESTORE_EMULATOR_HOST and a FIREBASE_PROJECT_ID that starts with demo-",
    );
  }

  return {
    port: Number(env.PORT || 3001),
    app: {
      version: pkg.version,
      firebase: {
        apiKey: read("FIREBASE_API_KEY"),
        authDomain: read("FIREBASE_AUTH_DOMAIN"),
        projectId,
        appId: read("FIREBASE_APP_ID"),
      },
      contactEmail: read("CONTACT_EMAIL"),
      authEmulator: auth && (env.AUTH_EMULATOR_PUBLIC_URL || `http://${auth}`),
    },
    clientUrl,
    ogImage: new URL(env.OG_IMAGE || "/og-default.png", clientUrl).href,
    adminEmail: read("ADMIN_EMAIL").trim().toLowerCase(),
  };
}
