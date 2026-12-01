import Link from "next/link";
import { Suspense, type ReactNode } from "react";
import { AppHeader, Button } from "@/components/ui";
import { requireProfile } from "@/lib/auth/session";
import { signOut } from "../auth/actions";

/** Header with the account menu, plus a content column aligned to it. */
export function DashboardShell({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <>
      <AppHeader>
        <Suspense fallback={null}>
          <AccountMenu />
        </Suspense>
      </AppHeader>
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-8 lg:px-12 lg:py-14">
        {/* Narrow pages sit in one centred column, back link included. */}
        {wide ? children : <div className="mx-auto max-w-3xl">{children}</div>}
      </main>
    </>
  );
}

async function AccountMenu() {
  const { profile } = await requireProfile();
  return (
    <div className="flex items-center gap-5">
      <Link href="/dashboard" className="font-mono text-sm text-muted hover:text-ink">
        @{profile.username}
      </Link>
      <form action={signOut}>
        <Button type="submit" variant="ghost" className="h-9 px-0 text-sm">
          Sign out
        </Button>
      </form>
    </div>
  );
}
