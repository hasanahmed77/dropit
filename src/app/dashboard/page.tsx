import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { AppHeader, Button } from "@/components/ui";
import { createClient } from "@/lib/supabase/server";
import { signOut } from "../auth/actions";

export default function DashboardPage() {
  return (
    <>
      <AppHeader>
        <form action={signOut}>
          <Button type="submit" variant="ghost" className="h-9 px-0 text-sm">
            Sign out
          </Button>
        </form>
      </AppHeader>
      {/* Same container as the header so the left edges line up; text stays readable width. */}
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-12 lg:py-14 [&>*]:max-w-3xl">
        <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
          Your folders
        </h1>
        <Suspense fallback={<p className="mt-4 font-mono text-sm text-muted">Loading…</p>}>
          <Account />
        </Suspense>
        <p className="mt-10 border-t-[1.5px] border-ink pt-4 text-[15px] leading-[1.45] text-muted">
          Folders arrive in Sprint 1. For now this page proves sign-in works end to end.
        </p>
      </main>
    </>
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
    <p className="mt-4 font-mono text-sm text-muted">
      Signed in as <span className="text-ink">{String(data.claims.email ?? "unknown")}</span>
    </p>
  );
}
