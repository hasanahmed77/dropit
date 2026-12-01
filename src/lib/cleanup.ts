import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * J-05: the nightly cleanup, run by Vercel Cron (src/app/api/cron/cleanup/route.ts).
 * Storage refuses SQL deletes on its tables, so files go through the Storage API: bytes first,
 * then rows, so a row never points at bytes we can't clean up.
 */

const DAY = 24 * 60 * 60 * 1000;
/** Per run, so one night with a backlog can't time out; the rest go tomorrow. */
const BATCH = 200;

export type CleanupResult = {
  expiredFolders: number;
  staleUploads: number;
  storageObjects: number;
  pinAttempts: number;
  oldReports: number;
};

type Db = ReturnType<typeof createAdminClient>;

async function removeObjects(db: Db, paths: string[]): Promise<number> {
  for (let i = 0; i < paths.length; i += 100) {
    const { error } = await db.storage.from("files").remove(paths.slice(i, i + 100));
    if (error) throw error;
  }
  return paths.length;
}

export async function runCleanup(
  now = new Date(),
  db: Db = createAdminClient(),
): Promise<CleanupResult> {
  const result: CleanupResult = {
    expiredFolders: 0,
    staleUploads: 0,
    storageObjects: 0,
    pinAttempts: 0,
    oldReports: 0,
  };

  // 1. Folders that expired over a day ago. The grace day means visitors see "This link has
  //    expired" rather than an instant 404. Taken-down folders stay, so an admin can review them.
  const { data: expired, error: e1 } = await db
    .from("folders")
    .select("id, files(storage_path)")
    .lt("expires_at", new Date(now.getTime() - DAY).toISOString())
    .is("disabled_at", null)
    .limit(BATCH);
  if (e1) throw e1;
  if (expired.length) {
    result.storageObjects += await removeObjects(
      db,
      expired.flatMap((f) => f.files.map((file) => file.storage_path)),
    );
    const { error } = await db
      .from("folders")
      .delete()
      .in(
        "id",
        expired.map((f) => f.id),
      );
    if (error) throw error;
    result.expiredFolders = expired.length;
  }

  // 2. Uploads that started a day ago and never finished (closed tab, lost connection).
  const { data: stale, error: e2 } = await db
    .from("files")
    .select("id, storage_path")
    .eq("status", "uploading")
    .lt("created_at", new Date(now.getTime() - DAY).toISOString())
    .limit(BATCH);
  if (e2) throw e2;
  if (stale.length) {
    result.storageObjects += await removeObjects(
      db,
      stale.map((f) => f.storage_path),
    );
    const { error } = await db
      .from("files")
      .delete()
      .in(
        "id",
        stale.map((f) => f.id),
      );
    if (error) throw error;
    result.staleUploads = stale.length;
  }

  // 3. PIN attempts only matter for the last hour of rate limiting; keep a day for debugging.
  const { count: attempts, error: e3 } = await db
    .from("pin_attempts")
    .delete({ count: "exact" })
    .lt("created_at", new Date(now.getTime() - DAY).toISOString());
  if (e3) throw e3;
  result.pinAttempts = attempts ?? 0;

  // 4. Resolved reports after 90 days.
  const { count: reports, error: e4 } = await db
    .from("reports")
    .delete({ count: "exact" })
    .not("resolved_at", "is", null)
    .lt("resolved_at", new Date(now.getTime() - 90 * DAY).toISOString());
  if (e4) throw e4;
  result.oldReports = reports ?? 0;

  return result;
}
