import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "tests/e2e",
  use: { baseURL: "http://localhost:3000", locale: "pt-PT", trace: "retain-on-failure" },
  webServer: {
    command: "npm run dev:demo",
    url: "http://localhost:3000/api/config",
    reuseExistingServer: !process.env.CI,
    gracefulShutdown: { signal: "SIGINT", timeout: 15_000 },
    timeout: 120_000,
  },
});
