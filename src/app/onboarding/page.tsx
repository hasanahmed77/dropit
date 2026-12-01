import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { AppHeader, Skeleton } from "@/components/ui";
import { safeNext } from "@/lib/auth/safe-next";
import { requireUser } from "@/lib/auth/session";
import { SITE_HOST } from "@/lib/site";
import { RESERVED_USERNAMES, toSlug } from "@/lib/validation";
import { ClaimUsernameForm } from "./claim-username-form";

export const metadata: Metadata = { title: "Pick your name" };

export default function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-6 py-10 lg:py-20">
        <p className="font-mono text-xs tracking-[0.08em] text-muted">ONE LAST STEP</p>
        <h1 className="mt-3 text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
          Pick your name.
        </h1>
        <p className="mt-4 text-[15px] leading-[1.45] text-muted lg:text-lg">
          It goes in every link you share, so keep it short.
        </p>
        <div className="mt-10 flex flex-1 flex-col">
          <Suspense fallback={<Skeleton className="h-[88px] w-full" />}>
            <Claim searchParams={searchParams} />
          </Suspense>
        </div>
      </main>
    </>
  );
}

async function Claim({ searchParams }: { searchParams: PageProps<"/onboarding">["searchParams"] }) {
  const next = safeNext([(await searchParams).next].flat()[0]);
  const { supabase, userId, email } = await requireUser("/onboarding");

  const { data: profile } = await supabase
    .from("profiles")
    .select("id")
    .eq("id", userId)
    .maybeSingle();
  if (profile) redirect(next);

  // Suggest the email's local part when it's already a valid name ("mustakim@gmail.com" → "mustakim").
  const guess = toSlug(email.split("@")[0] ?? "", 20);
  const suggestion = guess.length >= 3 && !RESERVED_USERNAMES.has(guess) ? guess : "";

  return <ClaimUsernameForm host={SITE_HOST} next={next} suggestion={suggestion} />;
}
