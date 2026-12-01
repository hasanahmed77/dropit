import { defineConfig, devices } from "@playwright/test";

/**
 * `npm run test:office`: present a real deck in Microsoft's live viewer, from this machine.
 * Needs the internet (Microsoft fetches the sample deck from GitHub), so it isn't part of CI.
 * Uses the dev server, where the /system/office test page exists. Next allows one dev server per
 * project, so if `npm run dev` is already running, point at it:
 * OFFICE_BASE_URL=http://localhost:3000 npm run test:office
 */
const external = process.env.OFFICE_BASE_URL;
const baseURL = external ?? "http://localhost:3200";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.live.spec.ts",
  reporter: "list",
  timeout: 120_000,
  use: { baseURL, viewport: { width: 1280, height: 800 } },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1280, height: 800 } },
    },
  ],
  webServer: external
    ? undefined
    : {
        command: "npm run dev -- -p 3200",
        url: "http://localhost:3200/system/office",
        reuseExistingServer: true,
        timeout: 180_000,
      },
});
