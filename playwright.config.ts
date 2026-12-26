import { defineConfig } from "@playwright/test";

const site = "http://localhost:3100";

// The built site on the server itself, as in the image, so the pages run under the real security headers.
export default defineConfig({
  testDir: "tests/e2e",
  // Every test shares one library, and the ones that change it use records of their own.
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  use: { baseURL: site, locale: "en-GB", trace: "retain-on-failure" },
  webServer: {
    command:
      'npm run build && npx --yes firebase-tools@16.0.1 emulators:exec --config tests/server/firebase.json --project demo-dance-library "node scripts/seed-demo.ts && node server/index.ts"',
    env: {
      NODE_ENV: "production",
      PORT: new URL(site).port,
      CLIENT_URL: site,
      FIREBASE_PROJECT_ID: "demo-dance-library",
      FIREBASE_API_KEY: "demo",
      FIREBASE_AUTH_DOMAIN: "demo-dance-library.firebaseapp.com",
      FIREBASE_APP_ID: "demo",
      CONTACT_EMAIL: "school@example.com",
    },
    url: `${site}/health`,
    gracefulShutdown: { signal: "SIGINT", timeout: 15_000 },
    timeout: 180_000,
  },
});
