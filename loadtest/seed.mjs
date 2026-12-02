// Q-05: seeds the data the k6 load test needs, through the local Supabase admin API:
// a user with one open folder (3 files) and two PIN-locked folders. Prints the k6 inputs as JSON.
// Local only, like the E2E helpers. Run with: node --experimental-strip-types loadtest/seed.mjs
import { createClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { hashPin } from "../src/lib/pin.ts";

try {
  process.loadEnvFile(".env.local");
} catch {
  // CI sets the variables directly.
}
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const secret = process.env.SUPABASE_SECRET_KEY;
const pinSecret = process.env.PIN_SECRET;
if (!url || !secret || !pinSecret)
  throw new Error("Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SECRET_KEY, PIN_SECRET");
if (!/^https?:\/\/(127\.0\.0\.1|localhost)/.test(url))
  throw new Error(`Refusing to seed a non-local Supabase (${url})`);

const PIN = "4821";
const db = createClient(url, secret, { auth: { persistSession: false } });
const tag = randomUUID().slice(0, 6);

const { data: created, error: userError } = await db.auth.admin.createUser({
  email: `load-${tag}@ezdeck.local`,
  password: `pw-${randomUUID()}`,
  email_confirm: true,
});
if (userError) throw userError;
const ownerId = created.user.id;
const username = `load-${tag}`;
await must(db.from("profiles").insert({ id: ownerId, username }));

async function folder(slug, pinHmac) {
  const id = randomUUID();
  await must(db.from("folders").insert({ id, owner_id: ownerId, slug }));
  if (pinHmac)
    await must(
      db
        .from("folders")
        .update({ pin_hmac: pinHmac(id) })
        .eq("id", id),
    );
  return id;
}

const openId = await folder("talk");
// Two PIN folders, one per attack scenario, so their rate limits don't mix.
await folder("exam", (id) => hashPin(pinSecret, id, PIN));
await folder("quiz", (id) => hashPin(pinSecret, id, PIN));

// Three small "slides" PDFs in the open folder, stored the way uploads store them.
const pdf = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF",
);
const fileIds = [];
for (const [i, name] of ["intro.pdf", "results.pdf", "demo.pdf"].entries()) {
  const id = randomUUID();
  const path = `${ownerId}/${openId}/${id}`;
  const { error } = await db.storage
    .from("files")
    .upload(path, pdf, { contentType: "application/pdf" });
  if (error) throw error;
  await must(
    db.from("files").insert({
      id,
      folder_id: openId,
      owner_id: ownerId,
      name,
      storage_path: path,
      mime: "application/pdf",
      size_bytes: pdf.length,
      position: i + 1,
      status: "ready",
    }),
  );
  fileIds.push(id);
}

// The PIN form is a server action; k6 calls it the way the browser does, by its action id.
const manifest = JSON.parse(readFileSync(".next/server/server-reference-manifest.json", "utf8"));
const unlockAction = Object.entries(manifest.node).find(
  ([, v]) => v.exportedName === "unlockFolder",
)?.[0];
if (!unlockAction)
  throw new Error(
    "unlockFolder not found in the build's action manifest (run npm run build first)",
  );

console.log(JSON.stringify({ username, openSlug: "talk", fileIds, unlockAction }));

async function must(query) {
  const { error } = await query;
  if (error) throw error;
}
