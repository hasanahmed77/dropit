import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Button, SkeletonRows } from "@/components/ui";
import { openReports, removedFolders, requireAdmin } from "@/lib/admin";
import { REPORT_REASONS } from "@/lib/reports";
import { DashboardShell } from "../dashboard/shell";
import { dismiss, restore, takeDown } from "./actions";

export const metadata: Metadata = { title: "Reports" };

export default function AdminPage() {
  return (
    <DashboardShell wide>
      <h1 className="text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
        Reports
      </h1>
      <Suspense
        fallback={
          <div className="mt-10">
            <SkeletonRows />
          </div>
        }
      >
        <Admin />
      </Suspense>
    </DashboardShell>
  );
}

const reasonLabel = (value: string) =>
  REPORT_REASONS.find((r) => r.value === value)?.label ?? value;

async function Admin() {
  await requireAdmin();
  const [reports, removed] = await Promise.all([openReports(), removedFolders()]);

  return (
    <>
      <p className="mt-4 text-sm text-muted">
        Open reports, grouped by link. Taking a link down hides its files from everyone, and its
        owner can&apos;t undo it.
      </p>

      {reports.length === 0 ? (
        <p className="mt-10 border-t-[1.5px] border-ink pt-4 text-muted">Nothing to review.</p>
      ) : (
        <ul aria-label="Reported links" className="mt-8 border-t-[1.5px] border-ink">
          {reports.map((f) => {
            const top = f.reports[0];
            return (
              <li
                key={f.folderId}
                className="flex flex-col gap-3 border-b border-line py-4 lg:flex-row lg:items-start"
              >
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/${f.username}/${f.slug}`}
                    className="font-mono text-[17px] font-medium hover:underline"
                    target="_blank"
                  >
                    /{f.username}/{f.slug}
                  </Link>
                  <p className="mt-1 text-sm text-muted">
                    {f.reports.length} {f.reports.length === 1 ? "report" : "reports"} · latest:{" "}
                    {reasonLabel(top.reason)}
                    {f.disabledAt ? " · already removed" : ""}
                  </p>
                  <ul className="mt-2 flex flex-col gap-1 text-sm">
                    {f.reports
                      .filter((r) => r.details)
                      .slice(0, 3)
                      .map((r, i) => (
                        <li key={i} className="border-l-2 border-line pl-3 text-muted">
                          “{r.details}”
                        </li>
                      ))}
                  </ul>
                </div>
                <div className="flex gap-2">
                  {!f.disabledAt ? (
                    <form action={takeDown.bind(null, f.folderId, top.reason)}>
                      <Button
                        type="submit"
                        variant="primary"
                        className="bg-accent-text hover:bg-accent-text/90"
                      >
                        Take down
                      </Button>
                    </form>
                  ) : null}
                  <form action={dismiss.bind(null, f.folderId)}>
                    <Button type="submit" variant="secondary">
                      Dismiss
                    </Button>
                  </form>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <h2 className="mt-14 text-2xl font-bold">Removed links</h2>
      {removed.length === 0 ? (
        <p className="mt-3 text-muted">None.</p>
      ) : (
        <ul aria-label="Removed links" className="mt-4 border-t-[1.5px] border-ink">
          {removed.map((f) => (
            <li key={f.folderId} className="flex items-center gap-3 border-b border-line py-3">
              <div className="min-w-0 flex-1">
                <p className="font-mono">
                  /{f.username}/{f.slug}
                </p>
                <p className="text-sm text-muted">{f.reason}</p>
              </div>
              <form action={restore.bind(null, f.folderId)}>
                <Button type="submit" variant="secondary">
                  Restore
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
