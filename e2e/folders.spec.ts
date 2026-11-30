import { expect, test } from "@playwright/test";
import { createUser, newUserWithProfile, signIn } from "./helpers";

test.describe("onboarding", () => {
  test("a new user is sent to pick a username, then lands on an empty dashboard", async ({
    page,
  }) => {
    const { username } = await newUserWithProfile(page);
    await expect(page.getByRole("heading", { name: "Your folders" })).toBeVisible();
    await expect(page.getByText("Start your first folder")).toBeVisible();
    await expect(page.getByRole("link", { name: `@${username}` })).toBeVisible();

    // Visiting onboarding again just bounces back: the name is claimed.
    await page.goto("/onboarding");
    await expect(page).toHaveURL(/\/dashboard$/);
  });

  test("a new user goes straight from sign-in to onboarding, never via the dashboard", async ({
    page,
  }) => {
    const user = await createUser();
    const visited: string[] = [];
    page.on("framenavigated", (frame) => {
      if (frame === page.mainFrame()) visited.push(new URL(frame.url()).pathname);
    });
    await signIn(page, user.email, user.password);
    await expect(page).toHaveURL(/\/onboarding/);
    expect(visited).not.toContain("/dashboard");
  });

  test("taken and reserved names are explained before submitting", async ({ page }) => {
    const user = await createUser();
    await signIn(page, user.email, user.password);
    await expect(page).toHaveURL(/\/onboarding/);

    const field = page.getByLabel("USERNAME");
    await field.fill("tester"); // seeded by supabase/seed.sql
    await expect(page.getByText("That name's taken. Try another.")).toBeVisible();
    await field.fill("admin");
    await expect(page.getByText("That name is reserved. Try another.")).toBeVisible();
    await field.fill("ab");
    await expect(page.getByText("At least 3 characters.")).toBeVisible();
    await expect(page.getByRole("button", { name: /^Claim / })).toBeDisabled();
  });
});

test.describe("folders", () => {
  test("create a folder, see it listed, and reject a duplicate", async ({ page }) => {
    const { username } = await newUserWithProfile(page);

    await page.getByRole("link", { name: "New folder" }).click();
    await expect(page).toHaveURL(/\/dashboard\/new$/);
    // Typing a course name with a space becomes a valid slug as you go.
    await page.getByLabel("FOLDER NAME").pressSequentially("CSE 327");
    await expect(page.getByLabel("FOLDER NAME")).toHaveValue("cse-327");
    await expect(page.getByText(new RegExp(`${username}/cse-327$`))).toBeVisible();
    await page.getByRole("button", { name: "Create folder" }).click();

    await expect(page).toHaveURL(/\/dashboard\/cse-327$/);
    await expect(page.getByRole("heading", { name: "cse-327" })).toBeVisible();
    await expect(page.getByText(/30 days left|29 days left/)).toBeVisible();

    await page.getByRole("link", { name: "← Your folders" }).click();
    await expect(page.getByRole("link", { name: "/cse-327" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Copy link to cse-327" })).toBeVisible();

    await page.goto("/dashboard/new");
    await page.getByLabel("FOLDER NAME").fill("cse-327");
    await page.getByRole("button", { name: "Create folder" }).click();
    await expect(page.getByText("You already have a folder called cse-327.")).toBeVisible();
  });

  test("someone else's folder shows as not found in your dashboard", async ({ page, browser }) => {
    await newUserWithProfile(page);
    await page.goto("/dashboard/new");
    await page.getByLabel("FOLDER NAME").fill("private-stuff");
    await page.getByRole("button", { name: "Create folder" }).click();
    await expect(page).toHaveURL(/\/dashboard\/private-stuff$/);

    const other = await browser.newPage();
    await newUserWithProfile(other);
    await other.goto("/dashboard/private-stuff");
    // Streamed pages keep a 200 status (Next.js adds noindex), so check what the user sees.
    await expect(other.getByRole("heading", { name: "Nothing at this link." })).toBeVisible();
    await expect(other.getByRole("heading", { name: "private-stuff" })).toHaveCount(0);
    await expect(other.locator('meta[name="robots"][content*="noindex"]').first()).toBeAttached();
    await other.close();
  });
});
