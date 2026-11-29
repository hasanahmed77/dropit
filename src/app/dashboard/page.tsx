import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Button, Wordmark } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";

export default function DashboardPage() {
  return (
    <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-6 pt-7 pb-8">
      <div className="flex items-center justify-between">
        <Wordmark />
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="h-9 px-0 text-sm">
            Sign out
          </Button>
        </form>
      </div>
      <Suspense fallback={<p className="mt-7 font-mono text-sm text-muted">Loading…</p>}>
        <Account />
      </Suspense>
      <p className="mt-10 text-[15px] leading-[1.45] text-muted">
        Folders arrive in Sprint 1. For now this page proves sign-in works end to end.
      </p>
    </main>
  );
}

async function Account() {
  // Session checks read the clock (token expiry), so this must never be prerendered.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  // The proxy already redirects signed-out visitors; this is the real check next to the data.
  if (!data?.claims) redirect("/?next=/dashboard");
  return (
    <p className="mt-7 font-mono text-sm text-muted">
      Signed in as <span className="text-ink">{String(data.claims.email ?? "unknown")}</span>
    </p>
  );
}
