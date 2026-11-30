"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { afterSignIn } from "@/lib/auth/post-sign-in";
import { safeNext } from "@/lib/auth/safe-next";
import { env, testLoginEnabled } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

async function origin(): Promise<string> {
  // Preview deploys each have their own URL, so prefer the request's origin.
  // Supabase only redirects to URLs on its allow-list, so a spoofed header can't send users elsewhere.
  return (await headers()).get("origin") ?? env.NEXT_PUBLIC_SITE_URL;
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next")?.toString());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await origin()}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect("/?error=oauth");
  redirect(data.url);
}

/** Email+password sign-in for local dev and E2E tests only. */
export async function signInWithTestAccount(formData: FormData) {
  if (!testLoginEnabled()) redirect("/?error=disabled");
  const next = safeNext(formData.get("next")?.toString());
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
  });
  if (error || !data.user) redirect("/?error=credentials");
  redirect(await afterSignIn(supabase, data.user.id, next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}
