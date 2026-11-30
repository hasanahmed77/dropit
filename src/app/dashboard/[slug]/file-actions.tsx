"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { deleteFolder, removeFile } from "./actions";

export function RemoveFileButton({ fileId, name }: { fileId: string; name: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  return (
    <>
      {error ? <span className="text-xs text-accent-text">{error}</span> : null}
      <Button
        size="icon"
        variant="ghost"
        className="text-muted no-underline hover:text-ink"
        aria-label={`Remove ${name}`}
        disabled={pending}
        onClick={() =>
          start(async () => {
            const result = await removeFile(fileId);
            if (!result.ok) setError(result.error);
            else router.refresh();
          })
        }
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
          <path d="M6 6l12 12M18 6L6 18" />
        </svg>
      </Button>
    </>
  );
}

/** Two steps on purpose: deleting a folder removes every file in it, for good. */
export function DeleteFolderButton({
  folderId,
  slug,
  fileCount,
}: {
  folderId: string;
  slug: string;
  fileCount: number;
}) {
  const [confirming, setConfirming] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();

  if (!confirming) {
    return (
      <Button variant="danger" className="h-10 px-0" onClick={() => setConfirming(true)}>
        Delete this folder
      </Button>
    );
  }

  const files = fileCount === 1 ? "1 file" : `${fileCount} files`;
  return (
    <div
      role="alertdialog"
      aria-labelledby="delete-folder-title"
      className="border-[1.5px] border-accent-text p-4"
    >
      <p id="delete-folder-title" className="font-bold">
        Delete {slug}
        {fileCount > 0 ? ` and its ${files}` : ""}?
      </p>
      <p className="mt-1 text-sm text-muted">
        The link stops working right away. This can&apos;t be undone.
      </p>
      {error ? <p className="mt-2 text-sm text-accent-text">{error}</p> : null}
      <div className="mt-4 flex gap-3">
        <Button
          variant="primary"
          className="bg-accent-text hover:bg-accent-text/90"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const result = await deleteFolder(folderId);
              if (result && !result.ok) setError(result.error);
            })
          }
        >
          {pending ? "Deleting…" : `Delete ${slug}`}
        </Button>
        <Button variant="secondary" disabled={pending} onClick={() => setConfirming(false)}>
          Keep it
        </Button>
      </div>
    </div>
  );
}
