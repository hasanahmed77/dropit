"use server";

import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth/session";
import { safeNext } from "@/lib/auth/safe-next";
import { firstError, usernameSchema } from "@/lib/validation";

export type UsernameCheck = { name: string; available: boolean; message: string };

/** Live availability check while typing. Format errors are answered without a DB call. */
export async function checkUsername(raw: string): Promise<UsernameCheck> {
  const name = raw.trim().toLowerCase();
  const formatError = firstError(usernameSchema, name);
  if (formatError) return { name, available: false, message: formatError };

  const { supabase } = await requireUser("/onboarding");
  const { data, error } = await supabase.rpc("username_available", { name });
  if (error) return { name, available: false, message: "Couldn't check right now. Try again." };
  return data
    ? { name, available: true, message: "Available" }
    : { name, available: false, message: "That name's taken. Try another." };
}

export type ClaimState = { error?: string; value?: string };

export async function claimUsername(_prev: ClaimState, formData: FormData): Promise<ClaimState> {
  const value = String(formData.get("username") ?? "");
  const parsed = usernameSchema.safeParse(value);
  if (!parsed.success) return { value, error: parsed.error.issues[0]?.message };

  const { supabase, userId } = await requireUser("/onboarding");
  const { error } = await supabase.from("profiles").insert({ id: userId, username: parsed.data });

  if (error?.code === "23505") {
    // Unique violation: either the name is taken or this user already has a profile.
    const { data: mine } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", userId)
      .maybeSingle();
    if (!mine) return { value, error: "That name's taken. Try another." };
  } else if (error?.code === "23514") {
    return { value, error: "That name isn't allowed. Try another." };
  } else if (error) {
    return { value, error: "Couldn't save your name. Try again." };
  }

  redirect(safeNext(formData.get("next")?.toString()));
}
