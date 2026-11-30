import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { CopyLink } from "@/components/ui";
import { requireProfile } from "@/lib/auth/session";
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
    .select("id, slug, expires_at")
    .eq("owner_id", profile.id)
    .eq("slug", slug.toLowerCase())
    .maybeSingle();
  if (error) throw error;
  if (!folder) notFound();

  const { data: files, error: filesError } = await supabase
    .from("files")
    .select("id, name, size_bytes, status")
    .eq("folder_id", folder.id)
    .order("position");
  if (filesError) throw filesError;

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
                <span className="block truncate text-[15px]">{f.name}</span>
                <span className="block text-xs text-muted">
                  {f.status === "ready"
                    ? formatBytes(Number(f.size_bytes))
                    : "Upload didn't finish. Remove it and try again."}
                </span>
              </span>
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
