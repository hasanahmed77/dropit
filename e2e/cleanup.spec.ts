import { expect, test } from "@playwright/test";
import { createClient } from "@supabase/supabase-js";
import { makePdf } from "./fixtures";
import { newUserWithProfile } from "./helpers";

const DAY = 24 * 60 * 60 * 1000;

function admin() {
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SECRET_KEY!, {
    auth: { persistSession: false },
  });
}

test("the cleanup route refuses callers without the cron secret", async ({ request }) => {
  expect((await request.get("/api/cron/cleanup")).status()).toBe(401);
  const wrong = await request.get("/api/cron/cleanup", {
    headers: { authorization: "Bearer nope" },
  });
  expect(wrong.status()).toBe(401);
});

test("nightly cleanup deletes long-expired folders, their stored files, and stale uploads", async ({
  page,
  request,
}) => {
  const { username } = await newUserWithProfile(page);
  await page.goto("/dashboard/new");
  await page.getByLabel("FOLDER NAME").fill("old");
  await page.getByRole("button", { name: "Create folder" }).click();
  await expect(page).toHaveURL(/\/dashboard\/old$/);
  await page
    .getByLabel("Choose files to upload")
    .setInputFiles({ name: "Deck.pdf", mimeType: "application/pdf", buffer: makePdf(1) });
  await expect(page.getByRole("list", { name: "Files" }).getByRole("listitem")).toHaveCount(1, {
    timeout: 30_000,
  });

  const db = admin();
  const { data: profile } = await db
    .from("profiles")
    .select("id")
    .eq("username", username)
    .single();
  const ownerId = profile!.id;
  const { data: folder } = await db
    .from("folders")
    .select("id")
    .eq("owner_id", ownerId)
    .eq("slug", "old")
    .single();

  // A second folder with an upload that started two days ago and never finished.
  const { data: other } = await db
    .from("folders")
    .insert({ owner_id: ownerId, slug: "stuck" })
    .select("id")
    .single();
  const staleId = crypto.randomUUID();
  await db.from("files").insert({
    id: staleId,
    folder_id: other!.id,
    owner_id: ownerId,
    name: "half.pdf",
    storage_path: `${ownerId}/${other!.id}/${staleId}`,
    mime: "application/pdf",
    size_bytes: 10,
    created_at: new Date(Date.now() - 2 * DAY).toISOString(),
  });

  // "old" expired two days ago: past the one-day grace period.
  await db
    .from("folders")
    .update({ expires_at: new Date(Date.now() - 2 * DAY).toISOString() })
    .eq("id", folder!.id);

  const res = await request.get("/api/cron/cleanup", {
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  expect(res.status()).toBe(200);
  const body = await res.json();
  expect(body.expiredFolders).toBeGreaterThanOrEqual(1);
  expect(body.staleUploads).toBeGreaterThanOrEqual(1);

  expect((await db.from("folders").select("id").eq("id", folder!.id)).data).toHaveLength(0);
  expect((await db.from("files").select("id").eq("id", staleId)).data).toHaveLength(0);
  expect((await db.storage.from("files").list(`${ownerId}/${folder!.id}`)).data).toHaveLength(0);
  // The folder with only a stale upload is still there; only the dead upload went.
  expect((await db.from("folders").select("id").eq("id", other!.id)).data).toHaveLength(1);
});
