import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLink, Skeleton, SkeletonRows } from "@/components/ui";
import { requireProfile, requireUser } from "@/lib/auth/session";
import { env } from "@/lib/env";
import { expiresSoon, timeLeft } from "@/lib/expiry";
import { fileTypeOf, formatBytes } from "@/lib/files";
import { folderUrl, SITE_HOST } from "@/lib/site";
import { DashboardShell } from "../shell";
import { DeleteFolderButton, RemoveFileButton } from "./file-actions";
import { Uploader } from "./uploader";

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
      .select("id, slug, expires_at")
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
            {timeLeft(folder.expires_at)} · no PIN
          </span>
          <CopyLink url={url} withLabel variant="primary" />
        </div>
      </section>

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
        <ol aria-label="Files" className="mt-2.5 border-t-[1.5px] border-ink">
          {files.map((f, i) => (
            <li key={f.id} className="flex items-center gap-3 border-b border-line py-2">
              <span className="w-5 font-mono text-[15px] font-bold text-accent-text">{i + 1}</span>
              <span className="w-11 border border-ink py-0.5 text-center font-mono text-[10px] font-bold">
                {fileTypeOf(f.name)?.label ?? "FILE"}
              </span>
              <span className="min-w-0 flex-1">
                {f.status === "ready" ? (
                  <a
                    href={`/dashboard/${folder.slug}/files/${f.id}`}
                    target="_blank"
                    rel="noopener"
                    className="block truncate text-[15px] hover:underline"
                  >
                    {f.name}
                  </a>
                ) : (
                  <span className="block truncate text-[15px]">{f.name}</span>
                )}
                <span className="block text-xs text-muted">
                  {f.status === "ready"
                    ? formatBytes(Number(f.size_bytes))
                    : "Upload didn't finish. Remove it and try again."}
                </span>
              </span>
              {f.status === "ready" ? (
                <a
                  href={`/dashboard/${folder.slug}/files/${f.id}?download=1`}
                  aria-label={`Download ${f.name}`}
                  className="flex size-11 shrink-0 items-center justify-center text-muted hover:text-ink"
                >
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M12 4v12M6 10l6 6 6-6M4 20h16" />
                  </svg>
                </a>
              ) : null}
              <RemoveFileButton fileId={f.id} name={f.name} />
            </li>
          ))}
        </ol>
      )}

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
