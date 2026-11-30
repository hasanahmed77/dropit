import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/**
 * Where to send someone right after signing in. New users go straight to onboarding instead of
 * flashing the dashboard first and being bounced there.
 */
export async function afterSignIn(
  supabase: SupabaseClient<Database>,
  userId: string,
  next: string,
): Promise<string> {
  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  return profile ? next : `/onboarding?next=${encodeURIComponent(next)}`;
}
