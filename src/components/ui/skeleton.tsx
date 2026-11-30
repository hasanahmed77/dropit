import { cn } from "./cn";

/** A placeholder block shaped like the content it stands in for, so pages don't jump on load. */
export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden="true" className={cn("animate-pulse bg-track", className)} />;
}

/** Placeholder rows matching the folder and file lists. */
export function SkeletonRows({ rows = 3 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="border-t-[1.5px] border-ink">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-b border-line py-3.5">
          <div className="flex flex-1 flex-col gap-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-28" />
          </div>
          <Skeleton className="size-11" />
        </div>
      ))}
    </div>
  );
}
