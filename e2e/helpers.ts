import { expect, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";

/**
 * Creates a fresh, confirmed user through the local Supabase admin API, so each test starts
 * clean and tests never depend on each other. Local/CI only: needs the local SUPABASE_SECRET_KEY.
 */
export async function createUser() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const secret = process.env.SUPABASE_SECRET_KEY;
  if (!url || !secret) throw new Error("Set NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY");
  if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(url)) {
    throw new Error(`Refusing to create test users on a non-local Supabase (${url})`);
  }
  const admin = createClient(url, secret, { auth: { persistSession: false } });
  const id = randomUUID().slice(0, 8);
  const email = `e2e-${id}@ezdeck.local`;
  const password = `pw-${randomUUID()}`;
  const { error } = await admin.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  return { email, password, id };
}

/** Signs in through the dev test-account form on the sign-in page. */
export async function signIn(page: Page, email: string, password: string, next = "/dashboard") {
  await page.goto(`/?next=${encodeURIComponent(next)}`);
  await page.getByText("DEV: TEST ACCOUNT").click();
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in with test account" }).click();
}

/** Signs in a brand-new user and claims a unique username; ends on the dashboard. */
export async function newUserWithProfile(page: Page) {
  const user = await createUser();
  await signIn(page, user.email, user.password);
  await expect(page).toHaveURL(/\/onboarding/);
  const username = `u-${user.id}`;
  await page.getByLabel("USERNAME").fill(username);
  await expect(page.getByText("✓ Available")).toBeVisible();
  await page.getByRole("button", { name: /^Claim / }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  return { ...user, username };
}
