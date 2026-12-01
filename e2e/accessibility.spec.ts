import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { makePdf } from "./fixtures";
import { newUserWithProfile } from "./helpers";

/** WCAG 2.x A and AA, the bar for public-sector and university sites. */
async function audit(page: Page, name: string) {
  await expect(page).toHaveTitle(/ezdeck/); // let streamed content and metadata settle
  await page.waitForLoadState("networkidle");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .exclude("iframe") // third-party content (Microsoft's viewer)
    .analyze();
  const summary = results.violations.map(
    (v) =>
      `${name}: ${v.id} (${v.impact}) ${v.help} → ${v.nodes
        .map((n) => n.target.join(" "))
        .slice(0, 3)
        .join(", ")}`,
  );
  expect(summary).toEqual([]);
}

test("signed-out pages pass axe", async ({ page }) => {
  await page.goto("/");
  await audit(page, "sign-in");
  await page.goto("/nobody-here/nothing");
  await expect(page.getByRole("heading", { name: "Nothing at this link." })).toBeVisible();
  await audit(page, "404");
});

test("owner pages and shared pages pass axe", async ({ page, browser }) => {
  const { username } = await newUserWithProfile(page);
  await audit(page, "dashboard (empty)");

  await page.goto("/dashboard/new");
  await audit(page, "new folder");
  await page.getByLabel("FOLDER NAME").fill("a11y");
  await page.getByRole("button", { name: "Create folder" }).click();
  await expect(page).toHaveURL(/\/dashboard\/a11y$/);
  await page.getByLabel("Choose files to upload").setInputFiles([
    { name: "Deck.pdf", mimeType: "application/pdf", buffer: makePdf(2) },
    { name: "Talk.key", mimeType: "application/vnd.apple.keynote", buffer: Buffer.from("key") },
  ]);
  await expect(page.getByRole("list", { name: "Files" }).getByRole("listitem")).toHaveCount(2, {
    timeout: 30_000,
  });
  await audit(page, "folder");
  await page.goto("/dashboard");
  await audit(page, "dashboard (with folders)");

  const pc = await (await browser.newContext()).newPage();
  await pc.goto(`/${username}/a11y`);
  await expect(pc.getByRole("list", { name: "Files" })).toBeVisible();
  await audit(pc, "shared folder");
  await pc.getByRole("button", { name: "Report this link" }).click();
  await audit(pc, "report form");
  await pc.goto(`/${username}/a11y/1`);
  await expect(pc.getByRole("img", { name: "Page 1 of 2" })).toBeVisible({ timeout: 20_000 });
  await audit(pc, "present (PDF)");
  await pc.context().close();
});

test("PIN gate and onboarding pass axe", async ({ page, browser }) => {
  const { username } = await newUserWithProfile(page);
  await page.goto("/dashboard/new");
  await page.getByLabel("FOLDER NAME").fill("locked");
  await page.getByRole("button", { name: "Create folder" }).click();
  await page.getByRole("button", { name: "Set a PIN" }).click();
  await page.getByRole("group", { name: "New PIN" }).getByLabel("PIN digit 1").focus();
  await page.keyboard.type("4821");
  await expect(page.getByRole("status")).toContainText("PIN saved");
  await audit(page, "folder settings (PIN on)");

  const pc = await (await browser.newContext()).newPage();
  await pc.goto(`/${username}/locked`);
  await expect(pc.getByText("Enter the PIN")).toBeVisible();
  await audit(pc, "PIN gate");
  await pc.context().close();
});
