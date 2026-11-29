import { expect, test } from "@playwright/test";

// Seeded by supabase/seed.sql; local and CI only.
const email = process.env.E2E_TEST_EMAIL ?? "test@ezdeck.local";
const password = process.env.E2E_TEST_PASSWORD ?? "ezdeck-local-test";

test("test account signs in, lands on the dashboard, and signs out", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);

  await page.getByText("DEV: TEST ACCOUNT").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in with test account" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("heading", { name: "Your folders" })).toBeVisible();
  await expect(page.getByRole("link", { name: "@tester" })).toBeVisible(); // seeded username

  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);

  // The session is really gone, not just hidden.
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);
});

test("wrong password shows an error and stays signed out", async ({ page }) => {
  await page.goto("/");
  await page.getByText("DEV: TEST ACCOUNT").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill("not-the-password");
  await page.getByRole("button", { name: "Sign in with test account" }).click();

  // Filter by text: Next.js also renders an empty role="alert" route announcer.
  await expect(
    page.getByRole("alert").filter({ hasText: "That email and password don't match" }),
  ).toBeVisible();
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);
});
