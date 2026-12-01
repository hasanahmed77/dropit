import { defineConfig, devices } from "@playwright/test";

/**
 * `npm run test:office`: present a real deck in Microsoft's live viewer, from this machine.
 * Needs the internet (Microsoft fetches the sample deck from GitHub), so it isn't part of CI.
 * Uses the dev server, where the /system/office test page exists.
 */
export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.live.spec.ts",
  reporter: "list",
  timeout: 120_000,
  use: { baseURL: "http://localhost:3200", viewport: { width: 1280, height: 800 } },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: {
    command: "npm run dev -- -p 3200",
    url: "http://localhost:3200/system/office",
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
