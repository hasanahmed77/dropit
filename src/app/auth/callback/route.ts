import { NextResponse, type NextRequest } from "next/server";
import { afterSignIn } from "@/lib/auth/post-sign-in";
import { safeNext } from "@/lib/auth/safe-next";
import { createClient } from "@/lib/supabase/server";

/** OAuth lands here with ?code=. Exchange it for a session cookie, then continue. */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = safeNext(searchParams.get("next"));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const destination = await afterSignIn(supabase, data.user.id, next);
      return NextResponse.redirect(new URL(destination, origin));
    }
  }

  return NextResponse.redirect(new URL("/?error=oauth", origin));
}
