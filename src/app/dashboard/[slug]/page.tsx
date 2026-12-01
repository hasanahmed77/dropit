import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLink, Skeleton, SkeletonRows } from "@/components/ui";
import { requireProfile, requireUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { closestKeepFor, expiresSoon, timeLeft } from "@/lib/expiry";
import { folderUrl, SITE_HOST } from "@/lib/site";
import { DashboardShell } from "../shell";
import { DeleteFolderButton } from "./file-actions";
import { FileList } from "./file-list";
import { FolderSettings } from "./folder-settings";
import { Uploader } from "./uploader";

export async function generateMetadata({
  params,
}: PageProps<"/dashboard/[slug]">): Promise<Metadata> {
  return { title: (await params).slug };
}

export default function FolderPage({ params }: PageProps<"/dashboard/[slug]">) {
  return (
    <DashboardShell>
      <Link href="/dashboard" className="font-mono text-sm text-muted hover:text-ink">
        ← Your folders
      </Link>
      <Suspense fallback={<FolderSkeleton />}>
        <Folder params={params} />
      </Suspense>
    </DashboardShell>
  );
}

async function Folder({ params }: { params: PageProps<"/dashboard/[slug]">["params"] }) {
  const slug = (await params).slug.toLowerCase();
  const next = `/dashboard/${slug}`;
  const { supabase, userId } = await requireUser(next);
  // One round trip instead of three: profile, folder and its files are fetched in parallel.
  // RLS limits every query to the signed-in user, so someone else's slug is a 404 here.
  const [{ profile }, folderResult, filesResult] = await Promise.all([
    requireProfile(next),
    supabase
      .from("folders")
      .select("id, slug, expires_at, pin_hmac, disabled_at, disabled_reason")
      .eq("owner_id", userId)
      .eq("slug", slug)
      .maybeSingle(),
    supabase
      .from("files")
      .select("id, name, size_bytes, status, folders!inner(slug)")
      .eq("owner_id", userId)
      .eq("folders.slug", slug)
      .order("position"),
  ]);
  if (folderResult.error) throw folderResult.error;
  if (filesResult.error) throw filesResult.error;
  const folder = folderResult.data;
  const files = filesResult.data;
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
            {timeLeft(folder.expires_at)} · {folder.pin_hmac ? "PIN on" : "no PIN"}
          </span>
          <CopyLink url={url} withLabel variant="primary" />
        </div>
      </section>

      {folder.disabled_at ? (
        <div role="alert" className="mt-6 border-[1.5px] border-accent-text bg-card p-4">
          <p className="font-bold text-accent-text">This link was removed by ezdeck.</p>
          <p className="mt-1 text-sm text-muted">
            Reason: {folder.disabled_reason ?? "it broke ezdeck's rules"}. Visitors see a
            &quot;removed&quot; page instead of your files.
          </p>
        </div>
      ) : null}

      <div className="mt-6">
        <Uploader folderId={folder.id} supabaseUrl={env.NEXT_PUBLIC_SUPABASE_URL} />
      </div>

      <div className="mt-8 flex justify-between font-mono text-[11px] tracking-[0.08em] text-muted">
        <span>FILES</span>
        <span>{files.length}</span>
      </div>
      {files.length === 0 ? (
        <p className="mt-2.5 border-t-[1.5px] border-ink pt-4 text-[15px] text-muted">
          No files yet. Add your slides and they&apos;ll show up here in order.
        </p>
      ) : (
        <FileList folderId={folder.id} slug={folder.slug} files={files} />
      )}

      <FolderSettings
        folderId={folder.id}
        keepFor={closestKeepFor(folder.expires_at)}
        hasPin={Boolean(folder.pin_hmac)}
      />

      <div className="mt-12">
        <DeleteFolderButton folderId={folder.id} slug={folder.slug} fileCount={files.length} />
      </div>
    </>
  );
}

function FolderSkeleton() {
  return (
    <div className="mt-6">
      <div className="border-[1.5px] border-ink bg-card">
        <div className="flex flex-col gap-3 px-4 pt-4 pb-4 lg:px-6 lg:pt-6">
          <Skeleton className="h-4 w-56" />
          <Skeleton className="h-10 w-40 lg:h-12" />
        </div>
        <div className="flex items-center justify-between border-t-[1.5px] border-ink px-4 py-3 lg:px-6">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-11 w-32" />
        </div>
      </div>
      <Skeleton className="mt-6 h-[88px] w-full" />
      <div className="mt-8">
        <SkeletonRows rows={2} />
      </div>
    </div>
  );
}
