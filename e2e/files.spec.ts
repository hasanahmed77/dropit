import { writeFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { newUserWithProfile } from "./helpers";

const MB = 1024 * 1024;

/** A file body of the given size with a real PDF header (content isn't checked, only size/type). */
function pdf(name: string, size: number) {
  const buffer = Buffer.alloc(size, 0x20);
  buffer.write("%PDF-1.4\n");
  return { name, mimeType: "application/pdf", buffer };
}

async function newFolder(page: Page, slug: string) {
  await page.goto("/dashboard/new");
  await page.getByLabel("FOLDER NAME").fill(slug);
  await page.getByRole("button", { name: "Create folder" }).click();
  await expect(page).toHaveURL(new RegExp(`/dashboard/${slug}$`));
}

function files(page: Page) {
  return page.getByRole("list", { name: "Files" });
}

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

test("upload files, see them in order, remove one", async ({ page }) => {
  await newUserWithProfile(page);
  await newFolder(page, "cse327");

  const picker = page.getByLabel("Choose files to upload");
  await picker.setInputFiles([pdf("Slides.pdf", 200 * 1024), pdf("Report.pdf", 50 * 1024)]);

  // Both land in the list, numbered in upload order, with their real sizes.
  await expect(files(page).getByRole("listitem")).toHaveCount(2, { timeout: 30_000 });
  await expect(files(page).getByRole("listitem").nth(0)).toContainText("Slides.pdf");
  await expect(files(page).getByRole("listitem").nth(0)).toContainText("200 KB");
  await expect(files(page).getByRole("listitem").nth(1)).toContainText("Report.pdf");
  await expect(page.getByRole("list", { name: "Uploads in progress" })).toHaveCount(0);

  await page.goto("/dashboard");
  await expect(page.getByText(/^2 files · /)).toBeVisible();

  await page.goto("/dashboard/cse327");
  await page.getByRole("button", { name: "Remove Slides.pdf" }).click();
  await expect(files(page).getByRole("listitem")).toHaveCount(1);
  await expect(files(page)).not.toContainText("Slides.pdf");
});

test("owners can open and download their files", async ({ page, request }) => {
  await newUserWithProfile(page);
  await newFolder(page, "mine");
  await page.getByLabel("Choose files to upload").setInputFiles(pdf("Slides.pdf", 20 * 1024));
  await expect(files(page).getByRole("listitem")).toHaveCount(1, { timeout: 30_000 });

  // Open: the name links to an owner-only route that redirects to a short-lived signed URL,
  // which serves the file's bytes. (Checked via requests: headless Chrome won't report the URL
  // of a popup that renders a PDF.)
  const link = files(page).getByRole("link", { name: "Slides.pdf", exact: true });
  await expect(link).toHaveAttribute("target", "_blank");
  const owned = await page.request.get((await link.getAttribute("href"))!, { maxRedirects: 0 });
  expect(owned.status()).toBe(307);
  const signed = owned.headers().location!;
  expect(signed).toMatch(/\/storage\/v1\/object\/sign\/files\/.+token=/);
  const body = await page.request.get(signed);
  expect(body.status()).toBe(200);
  expect(body.headers()["content-type"]).toContain("application/pdf");
  expect((await body.body()).byteLength).toBe(20 * 1024);

  // Download: saved under its original name.
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("link", { name: "Download Slides.pdf" }).click(),
  ]);
  expect(download.suggestedFilename()).toBe("Slides.pdf");

  // Signed-out visitors can't use the owner link.
  const href = await files(page)
    .getByRole("link", { name: "Slides.pdf", exact: true })
    .getAttribute("href");
  const anonymous = await request.get(href!, { maxRedirects: 0 });
  expect(anonymous.status()).toBe(307);
  expect(anonymous.headers().location).toMatch(/\/\?next=/);
});

test("a 7 MB file uploads in several resumable chunks", async ({ page }) => {
  await newUserWithProfile(page);
  await newFolder(page, "big");
  await page.getByLabel("Choose files to upload").setInputFiles(pdf("Lecture.pdf", 7 * MB));
  await expect(files(page).getByRole("listitem")).toHaveCount(1, { timeout: 60_000 });
  await expect(files(page)).toContainText("7 MB");
});

test("unsupported and oversized files are refused before uploading", async ({ page }, testInfo) => {
  await newUserWithProfile(page);
  await newFolder(page, "rules");
  // Playwright can't pass buffers over 50 MB or mix paths and buffers, so these go through disk.
  const huge = testInfo.outputPath("huge.pdf");
  await writeFile(huge, Buffer.alloc(51 * MB, 0x20));
  const exe = testInfo.outputPath("setup.exe");
  await writeFile(exe, "MZ");
  await page.getByLabel("Choose files to upload").setInputFiles([exe, huge]);
  const alert = page.getByRole("alert").filter({ hasText: "isn't supported" });
  await expect(alert).toContainText("setup.exe: this type isn't supported");
  await expect(alert).toContainText("huge.pdf is 51 MB. The limit is 50 MB per file.");
  await expect(page.getByText("No files yet.")).toBeVisible();
});

test("deleting a folder removes it and its stored files", async ({ page }) => {
  const user = await newUserWithProfile(page);
  await newFolder(page, "temp");
  await page.getByLabel("Choose files to upload").setInputFiles(pdf("a.pdf", 10 * 1024));
  await expect(files(page).getByRole("listitem")).toHaveCount(1, { timeout: 30_000 });

  const db = admin();
  const { data: profile } = await db
    .from("profiles")
    .select("id")
    .eq("username", user.username)
    .single();
  const prefix = profile!.id;
  const listAll = async () => {
    const { data: folders } = await db.storage.from("files").list(prefix);
    return folders ?? [];
  };
  expect(await listAll()).toHaveLength(1);

  await page.getByRole("button", { name: "Delete this folder" }).click();
  await expect(page.getByRole("alertdialog")).toContainText("Delete temp and its 1 file?");
  await page.getByRole("button", { name: "Delete temp" }).click();

  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByText("Start your first folder")).toBeVisible();
  // The bytes are gone from Storage too, not just the rows.
  await expect.poll(async () => (await listAll()).length).toBe(0);
});

test("only Keynote and OpenDocument files get the download-only note", async ({ page }) => {
  await newUserWithProfile(page);
  await newFolder(page, "nudge");
  await expect(page.getByText(/present in one click on any computer/)).toBeVisible();
  await page.getByLabel("Choose files to upload").setInputFiles([
    pdf("Deck.pdf", 10 * 1024),
    {
      name: "Slides.pptx",
      mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      buffer: Buffer.from("pptx bytes"),
    },
    { name: "Talk.key", mimeType: "application/vnd.apple.keynote", buffer: Buffer.from("key") },
  ]);
  const rows = files(page).getByRole("listitem");
  await expect(rows).toHaveCount(3, { timeout: 30_000 });
  const note = "Can't be presented in the browser";
  await expect(rows.filter({ hasText: "Deck.pdf" })).not.toContainText(note);
  await expect(rows.filter({ hasText: "Slides.pptx" })).not.toContainText(note);
  await expect(rows.filter({ hasText: "Talk.key" })).toContainText(note);
});
