"use server";

import { redirect } from "next/navigation";
import { requireProfile } from "@/lib/auth/session";
import { folderSlugSchema } from "@/lib/validation";

export type CreateFolderState = { error?: string; value?: string };

export async function createFolder(
  _prev: CreateFolderState,
  formData: FormData,
): Promise<CreateFolderState> {
  const value = String(formData.get("slug") ?? "");
  const parsed = folderSlugSchema.safeParse(value);
  if (!parsed.success) return { value, error: parsed.error.issues[0]?.message };

  const { supabase, profile } = await requireProfile("/dashboard/new");
  const { error } = await supabase
    .from("folders")
    .insert({ owner_id: profile.id, slug: parsed.data });

  if (error?.code === "23505") {
    return { value, error: `You already have a folder called ${parsed.data}.` };
  }
  if (error) return { value, error: "Couldn't create the folder. Try again." };

  redirect(`/dashboard/${parsed.data}`);
}
