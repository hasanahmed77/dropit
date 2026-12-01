import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonStyles, CopyLink, MonoUrl, Row, Skeleton, SkeletonRows } from "@/components/ui";
import { requireProfile, requireUser } from "@/lib/auth/session";
import { expiresSoon, timeLeft } from "@/lib/expiry";
import { folderUrl } from "@/lib/site";
import { DashboardShell } from "./shell";

export const metadata: Metadata = { title: "Your folders" };

export default function DashboardPage() {
  return (
    <DashboardShell>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
          Your folders
        </h1>
        <Link
          href="/dashboard/new"
          className={buttonStyles({ variant: "accent", size: "lg", className: "font-bold" })}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M12 4v16M4 12h16" />
          </svg>
          New folder
        </Link>
      </div>
      <Suspense
        fallback={
          <>
            <Skeleton className="mt-4 h-4 w-80 max-w-full" />
            <div className="mt-10">
              <SkeletonRows />
            </div>
          </>
        }
      >
        <Folders />
      </Suspense>
    </DashboardShell>
  );
}

async function Folders() {
  const { supabase, userId } = await requireUser();
  // Profile and folders in parallel: one round trip to the database instead of two.
  const [{ profile }, { data: folders, error }] = await Promise.all([
    requireProfile(),
    supabase
      .from("folders")
      .select("id, slug, expires_at, pin_hmac, disabled_at, files(count)")
      .eq("owner_id", userId)
      .eq("files.status", "ready")
      .order("created_at", { ascending: false }),
  ]);
  if (error) throw error;

  const now = new Date();
  return (
    <>
      <p className="mt-4 text-sm text-muted">
        Each folder is its own link: <MonoUrl username={profile.username} folder="folder-name" />
      </p>

      {folders.length === 0 ? (
        <div className="mt-10 border-[1.5px] border-ink p-6">
          <h2 className="text-xl font-bold">Start your first folder</h2>
          <p className="mt-2 text-[15px] text-muted">
            Name it after your course, like <span className="font-mono text-ink">cse327</span>, then
            add your slides. The name becomes the link.
          </p>
        </div>
      ) : (
        <>
          <div className="mt-10 flex justify-between font-mono text-[11px] tracking-[0.08em] text-muted">
            <span>YOUR FOLDERS</span>
            <span>{folders.length}</span>
          </div>
          <ul className="mt-2.5 border-t-[1.5px] border-ink">
            {folders.map((f) => (
              <Row
                key={f.id}
                title={
                  <span className="flex items-center gap-2">
                    <Link href={`/dashboard/${f.slug}`} className="hover:underline">
                      /{f.slug}
                    </Link>
                    {f.disabled_at ? (
                      <span className="border border-accent-text px-1 font-mono text-[10px] font-bold text-accent-text">
                        REMOVED
                      </span>
                    ) : null}
                    {f.pin_hmac ? (
                      <span className="border border-ink px-1 font-mono text-[10px] font-bold">
                        PIN
                      </span>
                    ) : null}
                  </span>
                }
                meta={
                  <span
                    className={
                      expiresSoon(f.expires_at, now) ? "font-medium text-accent-text" : undefined
                    }
                  >
                    {fileCountLabel(f.files)} · {timeLeft(f.expires_at, now)}
                  </span>
                }
                actions={
                  <CopyLink
                    url={folderUrl(profile.username, f.slug)}
                    label={`Copy link to ${f.slug}`}
                  />
                }
              />
            ))}
          </ul>
        </>
      )}
    </>
  );
}

function fileCountLabel(files: { count: number }[]) {
  const n = files[0]?.count ?? 0;
  return n === 0 ? "No files yet" : n === 1 ? "1 file" : `${n} files`;
}
