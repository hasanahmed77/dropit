import { expect, test } from "@playwright/test";

/**
 * Q-01: read-only checks of the critical public paths against a real deployment (preview or
 * production). Nothing here writes data, so it's safe to run against the live site. The full
 * write-path suite runs hermetically against local Supabase on every PR (e2e/*.spec.ts).
 */

test("home page: pitch, Google sign-in, share card, no dev login", async ({ page }) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Upload once. Present anywhere." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
  await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
    "content",
    /opengraph-image\.png/,
  );
  await expect(page.getByText("DEV: TEST ACCOUNT")).toHaveCount(0);
});

test("security headers are on", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("frame-src https://view.officeapps.live.com");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});

test("the dashboard sends signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);
});

test("a link that doesn't exist says so", async ({ page }) => {
  await page.goto("/nobody-here-zz/nothing-zz");
  await expect(page.getByRole("heading", { name: "Nothing at this link." })).toBeVisible();
});

test("the cleanup cron refuses callers without the secret", async ({ request }) => {
  expect((await request.get("/api/cron/cleanup")).status()).toBe(401);
  const wrong = await request.get("/api/cron/cleanup", {
    headers: { authorization: "Bearer not-the-secret" },
  });
  expect(wrong.status()).toBe(401);
});

test("development-only pages don't exist here", async ({ request }) => {
  expect((await request.get("/system/office")).status()).toBe(404);
});

test("icons and the share image are served", async ({ request }) => {
  // Servers name the .ico type differently (image/x-icon locally, image/vnd.microsoft.icon on
  // Vercel); both are the same format.
  for (const [path, type] of [
    ["/icon.svg", /^image\/svg\+xml/],
    ["/favicon.ico", /^image\/(x-icon|vnd\.microsoft\.icon)/],
    ["/apple-icon.png", /^image\/png/],
    ["/opengraph-image.png", /^image\/png/],
  ] as const) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(200);
    expect(res.headers()["content-type"], path).toMatch(type);
  }
});
