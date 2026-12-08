import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e/live",
  testMatch: "**/*.live.ts",
  workers: 1,
  outputDir: "./test-results/live",
  reporter: [["list"], ["json", { outputFile: "test-results/live-results.json" }]],
  use: {
    baseURL: "http://127.0.0.1:6174",
    viewport: { width: 1440, height: 939 },
    browserName: "chromium",
    channel: "chrome",
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: "bun e2e/live/server.ts",
      url: "http://127.0.0.1:3301/healthz",
      reuseExistingServer: false,
    },
    {
      command: "bun run dev --config e2e/live/vite.config.ts",
      url: "http://127.0.0.1:6174",
      reuseExistingServer: false,
    },
  ],
});
