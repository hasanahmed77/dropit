import { defineConfig, devices } from "@playwright/test";

/**
 * `npm run test:deployed`: the read-only smoke suite (e2e/deployed/) against a real deployment.
 * DEPLOYED_URL defaults to production. Protected Vercel previews need the project's
 * "Protection Bypass for Automation" secret in VERCEL_AUTOMATION_BYPASS_SECRET; it's sent as a
 * header and never logged.
 */
const bypass = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

export default defineConfig({
  testDir: "./e2e/deployed",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? [["github"], ["list"]] : "list",
  use: {
    baseURL: process.env.DEPLOYED_URL ?? "https://ezdeck.vercel.app",
    extraHTTPHeaders: bypass
      ? { "x-vercel-protection-bypass": bypass, "x-vercel-set-bypass-cookie": "true" }
      : {},
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
