import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLink } from "@/components/ui";
import { requireProfile } from "@/lib/auth/session";
import { expiresSoon, timeLeft } from "@/lib/expiry";
import { folderUrl, SITE_HOST } from "@/lib/site";
import { DashboardShell } from "../shell";

export default function FolderPage({ params }: PageProps<"/dashboard/[slug]">) {
  return (
    <DashboardShell>
      <Link href="/dashboard" className="font-mono text-sm text-muted hover:text-ink">
        ← Your folders
      </Link>
      <Suspense fallback={<p className="mt-6 font-mono text-sm text-muted">Loading…</p>}>
        <Folder params={params} />
      </Suspense>
    </DashboardShell>
  );
}

async function Folder({ params }: { params: PageProps<"/dashboard/[slug]">["params"] }) {
  const { slug } = await params;
  const { supabase, profile } = await requireProfile(`/dashboard/${slug}`);
  // RLS limits this to the signed-in user's folders, so someone else's slug is a 404 here.
  const { data: folder, error } = await supabase
    .from("folders")
    .select("slug, expires_at, created_at")
    .eq("owner_id", profile.id)
    .eq("slug", slug.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  if (!folder) notFound();

  const url = folderUrl(profile.username, folder.slug);
  const soon = expiresSoon(folder.expires_at);
  return (
    <>
      <section className="mt-6 border-[1.5px] border-ink bg-card">
        <div className="px-4 pt-4 pb-3 lg:px-6 lg:pt-6">
          <p className="font-mono text-sm text-muted lg:text-base">
            {SITE_HOST}/{profile.username}/
          </p>
          <h1 className="font-mono text-[34px] leading-tight font-bold tracking-[-0.02em] break-all lg:text-5xl">
            {folder.slug}
          </h1>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t-[1.5px] border-ink px-4 py-3 lg:px-6">
          <span className={soon ? "text-sm font-medium text-accent-text" : "text-sm text-muted"}>
            {timeLeft(folder.expires_at)} · no PIN
          </span>
          <CopyLink url={url} withLabel variant="primary" />
        </div>
      </section>

      <div className="mt-8 border-[1.5px] border-dashed border-line p-6 text-center">
        <p className="font-bold">No files yet</p>
        <p className="mt-1 text-sm text-muted">Uploading arrives in Sprint 2.</p>
      </div>
    </>
  );
}
