import { expect, test } from "@playwright/test";

test("sign-in page shows the pitch and the Google button", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "A link you can actually remember",
  );
  await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
});

test("dashboard redirects signed-out visitors to sign in", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page).toHaveURL(/\/\?next=%2Fdashboard$/);
});
