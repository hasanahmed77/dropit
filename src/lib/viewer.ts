import "server-only";
import { cache } from "react";
import { fileTypeOf } from "@/lib/files";
import { createAdminClient } from "@/lib/supabase/admin";
import { folderSlugSchema, usernameSchema } from "@/lib/validation";

/**
 * The public viewer's data access. Anonymous visitors have no RLS access, so this uses the
 * service-role client and does the access checks itself: the folder must exist, not be expired,
 * and not be PIN-locked. Only then are files listed or signed.
 */

/** How long a signed file link works. Long enough to load a big PDF; short enough to not leak. */
export const SIGNED_URL_SECONDS = 300;

export type FileKind = "pdf" | "image" | "video" | "other";

export type PublicFile = {
  id: string;
  name: string;
  label: string;
  kind: FileKind;
  sizeBytes: number;
};

export type PublicFolder =
  | { state: "ok"; username: string; slug: string; expiresAt: string; files: PublicFile[] }
  | { state: "expired"; username: string; slug: string }
  | { state: "locked"; username: string; slug: string }
  | { state: "missing" };

export function kindOf(mime: string): FileKind {
  if (mime === "application/pdf") return "pdf";
  if (mime.startsWith("image/")) return "image";
  if (mime.startsWith("video/")) return "video";
  return "other";
}

type Row = {
  id: string;
  slug: string;
  expires_at: string;
  pin_hmac: string | null;
  profiles: { username: string };
  files: {
    id: string;
    name: string;
    mime: string;
    size_bytes: number;
    status: string;
    position: number;
    storage_path: string;
  }[];
};

/** One query: folder, owner and files. Cached per request so page and metadata share it. */
const loadFolder = cache(async (username: string, slug: string): Promise<Row | null> => {
  // Malformed names can't exist, so don't spend a database call on them.
  if (!usernameSchema.safeParse(username).success) return null;
  if (!folderSlugSchema.safeParse(slug).success) return null;

  const { data, error } = await createAdminClient()
    .from("folders")
    .select(
      "id, slug, expires_at, pin_hmac, profiles!inner(username), files(id, name, mime, size_bytes, status, position, storage_path)",
    )
    .eq("profiles.username", username.toLowerCase())
    .eq("slug", slug.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  return data as Row | null;
});

export async function getPublicFolder(
  username: string,
  slug: string,
  now = new Date(),
): Promise<PublicFolder> {
  const row = await loadFolder(username, slug);
  if (!row) return { state: "missing" };
  const base = { username: row.profiles.username, slug: row.slug };
  if (new Date(row.expires_at) <= now) return { state: "expired", ...base };
  if (row.pin_hmac) return { state: "locked", ...base };

  const files = row.files
    .filter((f) => f.status === "ready")
    .sort((a, b) => a.position - b.position)
    .map((f) => ({
      id: f.id,
      name: f.name,
      label: fileTypeOf(f.name)?.label ?? "FILE",
      kind: kindOf(f.mime),
      sizeBytes: Number(f.size_bytes),
    }));
  return { state: "ok", ...base, expiresAt: row.expires_at, files };
}

/**
 * A short-lived signed URL for one file in a viewable folder, or null if the folder isn't
 * viewable or the file isn't in it. `download` makes the browser save it under its own name.
 */
export async function signPublicFile(
  username: string,
  slug: string,
  fileId: string,
  { download = false } = {},
): Promise<string | null> {
  const folder = await getPublicFolder(username, slug);
  if (folder.state !== "ok") return null;
  const row = await loadFolder(username, slug);
  const file = row?.files.find((f) => f.id === fileId && f.status === "ready");
  if (!file) return null;

  const { data, error } = await createAdminClient()
    .storage.from("files")
    .createSignedUrl(
      file.storage_path,
      SIGNED_URL_SECONDS,
      download ? { download: file.name } : undefined,
    );
  return error || !data ? null : data.signedUrl;
}
