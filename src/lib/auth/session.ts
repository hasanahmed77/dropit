import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { connection } from "next/server";
import { createClient } from "@/lib/supabase/server";

export type Profile = { id: string; username: string };

/**
 * Cached per request (React cache), so a header and a page can both call it for one query.
 *
 * The data access layer for signed-in pages. Reads the session at request time and redirects
 * when it's missing. The proxy does an optimistic check too; this is the one that counts.
 */
export const requireUser = cache(async function requireUser(next = "/dashboard") {
  // Session checks read the clock (token expiry), so this must never be prerendered.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) redirect(`/?next=${encodeURIComponent(next)}`);
  return { supabase, userId: claims.sub, email: String(claims.email ?? "") };
});

/** Like requireUser, but also needs a claimed username; sends new users to onboarding. */
export const requireProfile = cache(async function requireProfile(next = "/dashboard") {
  const session = await requireUser(next);
  const { data: profile, error } = await session.supabase
    .from("profiles")
    .select("id, username")
    .eq("id", session.userId)
    .maybeSingle();
  if (error) throw error;
  if (!profile) redirect(`/onboarding?next=${encodeURIComponent(next)}`);
  return { ...session, profile: profile as Profile };
});
