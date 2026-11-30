"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { checkUpload, MAX_FILE_BYTES } from "@/lib/files";

const BUCKET = "files";

type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string };

/**
 * Step 1 of an upload: check the file against the rules and reserve a storage path.
 * Storage policy only lets the browser write to a path reserved here.
 */
export async function startUpload(
  folderId: string,
  file: { name: string; size: number },
): Promise<Result<{ fileId: string; path: string; mime: string }>> {
  const { supabase, profile } = await requireProfile();

  const { data: folder } = await supabase
    .from("folders")
    .select("id")
    .eq("id", folderId)
    .maybeSingle();
  if (!folder) return { ok: false, error: "That folder doesn't exist anymore." };

  const { data: mine, error: usageError } = await supabase
    .from("files")
    .select("folder_id, size_bytes, position");
  if (usageError) return { ok: false, error: "Couldn't check your storage. Try again." };

  const used = mine.reduce((sum, f) => sum + Number(f.size_bytes), 0);
  const inFolder = mine.filter((f) => f.folder_id === folderId);
  const check = checkUpload(file, used, inFolder.length);
  if (!check.ok) return check;

  const fileId = crypto.randomUUID();
  const path = `${profile.id}/${folderId}/${fileId}`;
  const position = inFolder.reduce((max, f) => Math.max(max, f.position), 0) + 1;

  const { error } = await supabase.from("files").insert({
    id: fileId,
    folder_id: folderId,
    owner_id: profile.id,
    name: check.name,
    storage_path: path,
    mime: check.mime,
    size_bytes: file.size,
    position,
  });
  if (error) return { ok: false, error: "Couldn't start the upload. Try again." };
  return { ok: true, fileId, path, mime: check.mime };
}

/**
 * Step 3: the bytes are in Storage. Trust what Storage reports, not what the browser said,
 * then mark the file ready. Anything that doesn't match is removed.
 */
export async function finishUpload(fileId: string): Promise<Result> {
  const { supabase } = await requireProfile();
  const { data: file } = await supabase
    .from("files")
    .select("storage_path, mime, status")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return { ok: false, error: "That upload was cancelled." };
  if (file.status === "ready") return { ok: true };

  const { data: info, error } = await supabase.storage.from(BUCKET).info(file.storage_path);
  const size = info?.size ?? 0;
  if (error || !info || size <= 0 || size > MAX_FILE_BYTES || info.contentType !== file.mime) {
    await discard(supabase, fileId, file.storage_path);
    return { ok: false, error: "The upload didn't arrive intact. Try again." };
  }

  const { error: updateError } = await supabase
    .from("files")
    .update({ status: "ready", size_bytes: size })
    .eq("id", fileId);
  if (updateError) return { ok: false, error: "Couldn't finish the upload. Try again." };
  return { ok: true };
}

/** Cancel an in-progress upload and free its reservation. */
export async function cancelUpload(fileId: string): Promise<Result> {
  const { supabase } = await requireProfile();
  const { data: file } = await supabase
    .from("files")
    .select("storage_path, status")
    .eq("id", fileId)
    .maybeSingle();
  if (file && file.status === "uploading") await discard(supabase, fileId, file.storage_path);
  return { ok: true };
}

/** U-04: remove a file from its folder, bytes included. */
export async function removeFile(fileId: string): Promise<Result> {
  const { supabase } = await requireProfile();
  const { data: file } = await supabase
    .from("files")
    .select("storage_path")
    .eq("id", fileId)
    .maybeSingle();
  if (!file) return { ok: true };
  const ok = await discard(supabase, fileId, file.storage_path);
  return ok ? { ok: true } : { ok: false, error: "Couldn't remove that file. Try again." };
}

/** D-04: delete a folder and every file in it, then go back to the list. */
export async function deleteFolder(folderId: string): Promise<Result> {
  const { supabase } = await requireProfile();
  const { data: files, error } = await supabase
    .from("files")
    .select("storage_path")
    .eq("folder_id", folderId);
  if (error) return { ok: false, error: "Couldn't delete the folder. Try again." };

  if (files.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(BUCKET)
      .remove(files.map((f) => f.storage_path));
    if (storageError) return { ok: false, error: "Couldn't delete the folder's files. Try again." };
  }
  // Deleting the folder cascades to its file rows.
  const { error: deleteError } = await supabase.from("folders").delete().eq("id", folderId);
  if (deleteError) return { ok: false, error: "Couldn't delete the folder. Try again." };
  redirect("/dashboard");
}

type Supabase = Awaited<ReturnType<typeof requireProfile>>["supabase"];

/** Removes the bytes first, then the row, so a row never points at nothing it can't clean up. */
async function discard(supabase: Supabase, fileId: string, path: string): Promise<boolean> {
  const { error: storageError } = await supabase.storage.from(BUCKET).remove([path]);
  if (storageError) return false;
  const { error } = await supabase.from("files").delete().eq("id", fileId);
  return !error;
}

/** U-05: save a new file order for a folder (positions 1..n in the order given). */
export async function reorderFiles(folderId: string, fileIds: string[]): Promise<Result> {
  const { supabase } = await requireProfile();
  const { error } = await supabase.rpc("reorder_files", {
    p_folder_id: folderId,
    p_file_ids: fileIds,
  });
  return error ? { ok: false, error: "Couldn't save the new order. Try again." } : { ok: true };
}
