"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type DragEvent } from "react";
import { Button, cn } from "@/components/ui";
import { fileTypeOf, formatBytes, isPresentable } from "@/lib/files";
import { reorderFiles } from "./actions";
import { RemoveFileButton } from "./file-actions";

export type OwnerFile = { id: string; name: string; size_bytes: number; status: string };

/**
 * The owner's file list. The order here is the order on the public page (and keys 1–9).
 * Reorder by dragging (desktop) or with the move buttons (keyboard, touch, screen readers).
 */
export function FileList({
  folderId,
  slug,
  files: initial,
}: {
  folderId: string;
  slug: string;
  files: OwnerFile[];
}) {
  const router = useRouter();
  const [files, setFiles] = useState(initial);
  const [saving, startSaving] = useTransition();
  const [error, setError] = useState<string>();
  const [dragging, setDragging] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const [announcement, setAnnouncement] = useState("");

  // Server data changed (upload, remove): take it, unless we're mid-save.
  const [lastInitial, setLastInitial] = useState(initial);
  if (initial !== lastInitial && !saving) {
    setLastInitial(initial);
    setFiles(initial);
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= files.length || from === to) return;
    const next = [...files];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    setFiles(next);
    setAnnouncement(`${item.name} moved to position ${to + 1} of ${next.length}.`);
    setError(undefined);
    startSaving(async () => {
      const result = await reorderFiles(
        folderId,
        next.map((f) => f.id),
      );
      if (!result.ok) {
        setError(result.error);
        setFiles(files); // roll back
      } else router.refresh();
    });
  }

  function onDrop(e: DragEvent, to: number) {
    e.preventDefault();
    if (dragging !== null) move(dragging, to);
    setDragging(null);
    setOver(null);
  }

  return (
    <>
      <ol aria-label="Files" className="mt-2.5 border-t-[1.5px] border-ink">
        {files.map((f, i) => (
          <li
            key={f.id}
            draggable
            onDragStart={() => setDragging(i)}
            onDragEnd={() => {
              setDragging(null);
              setOver(null);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setOver(i);
            }}
            onDrop={(e) => onDrop(e, i)}
            className={cn(
              "flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-line py-2",
              dragging === i && "opacity-40",
              over === i && dragging !== null && dragging !== i && "border-t-2 border-t-ink",
            )}
          >
            <span
              aria-hidden="true"
              title="Drag to reorder"
              className="hidden cursor-grab text-faint active:cursor-grabbing lg:block"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
              >
                <path d="M4 9h16M4 15h16" />
              </svg>
            </span>
            <span className="w-5 font-mono text-[15px] font-bold text-accent-text">{i + 1}</span>
            <span className="hidden w-11 border border-ink py-0.5 text-center font-mono text-[10px] font-bold sm:block">
              {fileTypeOf(f.name)?.label ?? "FILE"}
            </span>
            <span className="min-w-0 flex-1">
              {f.status === "ready" ? (
                <a
                  href={`/dashboard/${slug}/files/${f.id}`}
                  target="_blank"
                  rel="noopener"
                  draggable={false}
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
            {files.length > 1 ? (
              <span className="flex">
                <MoveButton
                  label={`Move ${f.name} up`}
                  disabled={i === 0}
                  onClick={() => move(i, i - 1)}
                  d="M12 19V5M6 11l6-6 6 6"
                />
                <MoveButton
                  label={`Move ${f.name} down`}
                  disabled={i === files.length - 1}
                  onClick={() => move(i, i + 1)}
                  d="M12 5v14M6 13l6 6 6-6"
                />
              </span>
            ) : null}
            {f.status === "ready" ? (
              <a
                href={`/dashboard/${slug}/files/${f.id}?download=1`}
                aria-label={`Download ${f.name}`}
                draggable={false}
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
            {f.status === "ready" && !isPresentable(f.name) ? (
              // Its own full-width line, so it never squeezes the file name on a phone.
              <p className="-mt-1 basis-full pb-1 pl-8 text-xs text-accent-text sm:pl-[5.5rem] lg:pl-[6.75rem]">
                Can&apos;t be presented in the browser: visitors will have to download it. Export it
                as PDF or PowerPoint for one-click presenting.
              </p>
            ) : null}
          </li>
        ))}
      </ol>
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {error ? <p className="mt-2 text-sm text-accent-text">{error}</p> : null}
      {files.length > 1 ? (
        <p className="mt-2 text-xs text-muted">
          This order is the order people see.{" "}
          <span className="hidden lg:inline">Drag rows or use the arrows to change it.</span>
        </p>
      ) : null}
    </>
  );
}

function MoveButton({
  label,
  disabled,
  onClick,
  d,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  d: string;
}) {
  return (
    <Button
      size="icon"
      variant="ghost"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="size-9 text-muted no-underline hover:text-ink disabled:opacity-25"
    >
      <svg
        width="16"
        height="16"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
      >
        <path d={d} />
      </svg>
    </Button>
  );
}
