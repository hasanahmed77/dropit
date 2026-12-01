import "server-only";
import { notFound } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * S-02: admin-only data access. Admins are marked in the database (profiles.is_admin, settable
 * only from SQL). Everyone else gets a plain 404, so the admin area doesn't reveal it exists.
 */
export async function requireAdmin() {
  const session = await requireProfile("/admin");
  const { data } = await session.supabase
    .from("profiles")
    .select("is_admin")
    .eq("id", session.userId)
    .single();
  if (!data?.is_admin) notFound();
  return session;
}

export type ReportedFolder = {
  folderId: string;
  username: string;
  slug: string;
  disabledAt: string | null;
  reports: { reason: string; details: string | null; createdAt: string }[];
};

/** Open reports, grouped by folder, most-reported first. */
export async function openReports(): Promise<ReportedFolder[]> {
  const { data, error } = await createAdminClient()
    .from("reports")
    .select(
      "reason, details, created_at, folders!inner(id, slug, disabled_at, profiles!inner(username))",
    )
    .is("resolved_at", null)
    .order("created_at", { ascending: false })
    .limit(500);
  if (error) throw error;

  const byFolder = new Map<string, ReportedFolder>();
  for (const r of data) {
    const f = r.folders as unknown as {
      id: string;
      slug: string;
      disabled_at: string | null;
      profiles: { username: string };
    };
    const entry = byFolder.get(f.id) ?? {
      folderId: f.id,
      username: f.profiles.username,
      slug: f.slug,
      disabledAt: f.disabled_at,
      reports: [],
    };
    entry.reports.push({ reason: r.reason, details: r.details, createdAt: r.created_at });
    byFolder.set(f.id, entry);
  }
  return [...byFolder.values()].sort((a, b) => b.reports.length - a.reports.length);
}

/** Folders currently taken down, newest first. */
export async function removedFolders() {
  const { data, error } = await createAdminClient()
    .from("folders")
    .select("id, slug, disabled_at, disabled_reason, profiles!inner(username)")
    .not("disabled_at", "is", null)
    .order("disabled_at", { ascending: false })
    .limit(200);
  if (error) throw error;
  return data.map((f) => ({
    folderId: f.id,
    slug: f.slug,
    username: (f.profiles as unknown as { username: string }).username,
    disabledAt: f.disabled_at as string,
    reason: f.disabled_reason,
  }));
}

export async function setTakedown(folderId: string, reason: string | null) {
  const db = createAdminClient();
  const now = new Date().toISOString();
  const { error } = await db
    .from("folders")
    .update({ disabled_at: reason ? now : null, disabled_reason: reason })
    .eq("id", folderId);
  if (error) throw error;
  if (reason) await resolveReports(folderId, "removed");
}

export async function resolveReports(folderId: string, resolution: "removed" | "dismissed") {
  const { error } = await createAdminClient()
    .from("reports")
    .update({ resolved_at: new Date().toISOString(), resolution })
    .eq("folder_id", folderId)
    .is("resolved_at", null);
  if (error) throw error;
}
