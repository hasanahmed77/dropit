import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Skeleton } from "@/components/ui";
import { requireProfile } from "@/lib/auth/session";
import { SITE_HOST } from "@/lib/site";
import { DashboardShell } from "../shell";
import { NewFolderForm } from "./new-folder-form";

export const metadata: Metadata = { title: "New folder" };

export default function NewFolderPage() {
  return (
    <DashboardShell>
      <Link href="/dashboard" className="font-mono text-sm text-muted hover:text-ink">
        ← Your folders
      </Link>
      <h1 className="mt-6 text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
        Name your folder.
      </h1>
      <p className="mt-4 text-[15px] leading-[1.45] text-muted lg:text-lg">
        The name is the link. You&apos;ll add files on the next screen.
      </p>
      <div className="mt-10">
        <Suspense fallback={<Skeleton className="h-[88px] w-full" />}>
          <Form />
        </Suspense>
      </div>
    </DashboardShell>
  );
}

async function Form() {
  const { profile } = await requireProfile("/dashboard/new");
  return <NewFolderForm host={SITE_HOST} username={profile.username} />;
}
