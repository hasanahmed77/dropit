import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { makePdf } from "./fixtures";
import { newUserWithProfile } from "./helpers";

function db() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

test("report a link, an admin takes it down, then restores it", async ({ page, browser }) => {
  // Owner shares a folder.
  const owner = await newUserWithProfile(page);
  await page.goto("/dashboard/new");
  await page.getByLabel("FOLDER NAME").fill("reported");
  await page.getByRole("button", { name: "Create folder" }).click();
  await expect(page).toHaveURL(/\/dashboard\/reported$/);
  await page
    .getByLabel("Choose files to upload")
    .setInputFiles({ name: "Deck.pdf", mimeType: "application/pdf", buffer: makePdf(1) });
  await expect(page.getByRole("list", { name: "Files" }).getByRole("listitem")).toHaveCount(1, {
    timeout: 30_000,
  });
  const link = `/${owner.username}/reported`;

  // A visitor reports it.
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto(link);
  await visitor.getByRole("button", { name: "Report this link" }).click();
  await visitor.getByRole("button", { name: "Send report" }).click();
  await expect(visitor.getByRole("alert").filter({ hasText: "Pick a reason." })).toBeVisible();
  await visitor.getByLabel("Spam, scam or malware").check();
  await visitor.getByLabel(/Anything else/).fill("Looks like a phishing deck");
  await visitor.getByRole("button", { name: "Send report" }).click();
  await expect(visitor.getByText("Thanks. We'll take a look.")).toBeVisible();

  // The owner is not an admin: /admin doesn't exist for them.
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Nothing at this link." })).toBeVisible();

  // An admin reviews it. (Admins are set from SQL only.)
  const adminPage = await (await browser.newContext()).newPage();
  const mod = await newUserWithProfile(adminPage);
  await db().from("profiles").update({ is_admin: true }).eq("username", mod.username);
  await adminPage.goto("/admin");
  const row = adminPage
    .getByRole("list", { name: "Reported links" })
    .getByRole("listitem")
    .filter({ hasText: link });
  await expect(row).toContainText("Spam, scam or malware");
  await expect(row).toContainText("Looks like a phishing deck");
  await row.getByRole("button", { name: "Take down" }).click();
  await expect(
    adminPage
      .getByRole("list", { name: "Removed links" })
      .getByRole("listitem")
      .filter({ hasText: link }),
  ).toBeVisible();

  // Visitors see "removed", file links stop working, and the owner is told.
  await visitor.goto(link);
  await expect(visitor.getByRole("heading", { name: "This link was removed." })).toBeVisible();
  await visitor.goto(`${link}/1`);
  await expect(visitor.getByRole("heading", { name: "This link was removed." })).toBeVisible();
  await page.goto("/dashboard/reported");
  await expect(page.getByRole("alert").filter({ hasText: "removed by ezdeck" })).toBeVisible();
  await page.goto("/dashboard");
  await expect(page.getByText("REMOVED")).toBeVisible();

  // Restoring brings it back.
  await adminPage
    .getByRole("list", { name: "Removed links" })
    .getByRole("listitem")
    .filter({ hasText: link })
    .getByRole("button", { name: "Restore" })
    .click();
  await expect(
    adminPage
      .getByRole("listitem")
      .filter({ hasText: link })
      .getByRole("button", { name: "Restore" }),
  ).toHaveCount(0);
  await visitor.goto(link);
  await expect(visitor.getByRole("list", { name: "Files" })).toContainText("Deck.pdf");

  await visitor.context().close();
  await adminPage.context().close();
});

test("security headers are on every response", async ({ request }) => {
  const res = await request.get("/");
  const h = res.headers();
  expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
  expect(h["content-security-policy"]).toContain("frame-src https://view.officeapps.live.com");
  expect(h["x-content-type-options"]).toBe("nosniff");
  expect(h["x-frame-options"]).toBe("DENY");
  expect(h["referrer-policy"]).toBe("strict-origin-when-cross-origin");
});
