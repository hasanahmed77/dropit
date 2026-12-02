import { expect, test } from "@playwright/test";

test("sign-in page shows the pitch and the Google button", async ({ page }) => {
  await page.goto("/");
  // The headline types itself out; its accessible name is the whole sentence from the start.
  await expect(
    page.getByRole("heading", { level: 1, name: "Upload once. Present anywhere." }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("dashboard redirects signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);
});

test("the logo goes home, and the tab has an icon", async ({ page }) => {
  await page.goto("/nobody-here/nothing");
  await page.getByRole("banner").getByRole("link", { name: "ezdeck", exact: true }).click();
  await expect(page).toHaveURL(/\/$/);
  await page.goto("/");
  await expect(page.locator('link[rel="icon"][href*="icon.svg"]')).toBeAttached();
  expect((await page.request.get("/favicon.ico")).ok()).toBe(true);
});

test("shared links get a preview card", async ({ page }) => {
  await page.goto("/");
  const og = await page.locator('meta[property="og:image"]').getAttribute("content");
  expect(og).toMatch(/\/opengraph-image\.png/);
  await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute(
    "content",
    "summary_large_image",
  );
  const image = await page.request.get(new URL(og!).pathname + new URL(og!).search);
  expect(image.headers()["content-type"]).toBe("image/png");
});
