"use client";

import { useRouter } from "next/navigation";
import { useCallback, useRef, useState, type DragEvent } from "react";
import * as tus from "tus-js-client";
import { Button, cn } from "@/components/ui";
import { ACCEPT, checkUpload, formatBytes, UPLOAD_CHUNK_BYTES } from "@/lib/files";
import { createClient } from "@/lib/supabase/client";
import { cancelUpload, finishUpload, startUpload } from "./actions";

type Status = "queued" | "uploading" | "finishing" | "error";
type Item = {
  key: string;
  file: File;
  status: Status;
  progress: number;
  error?: string;
  fileId?: string;
};

/**
 * Direct, resumable uploads to Supabase Storage (TUS). Bytes never pass through our server,
 * so there's no request-size limit, and a dropped connection resumes instead of restarting.
 */
export function Uploader({ folderId, supabaseUrl }: { folderId: string; supabaseUrl: string }) {
  const router = useRouter();
  const [items, setItems] = useState<Item[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const busy = useRef(false);
  // Running uploads by item key, so Cancel can stop the transfer and settle its promise.
  const running = useRef(new Map<string, { upload: tus.Upload; settle: (r: string) => void }>());
  const cancelled = useRef(new Set<string>());

  // A ref mirrors state so the upload loop always sees the latest list.
  const itemsRef = useRef<Item[]>([]);
  const update = useCallback((fn: (all: Item[]) => Item[]) => {
    itemsRef.current = fn(itemsRef.current);
    setItems(itemsRef.current);
  }, []);
  const patch = useCallback(
    (key: string, change: Partial<Item>) =>
      update((all) => all.map((i) => (i.key === key ? { ...i, ...change } : i))),
    [update],
  );

  const runOne = useCallback(
    async (item: Item) => {
      patch(item.key, { status: "uploading", progress: 0, error: undefined });

      const started = await startUpload(folderId, { name: item.file.name, size: item.file.size });
      if (!started.ok) return patch(item.key, { status: "error", error: started.error });
      if (cancelled.current.has(item.key)) {
        await cancelUpload(started.fileId); // cancelled while we were reserving the path
        return;
      }
      patch(item.key, { fileId: started.fileId });

      const supabase = createClient();
      const outcome = await new Promise<"done" | "cancelled" | string>((resolve) => {
        const upload = new tus.Upload(item.file, {
          endpoint: `${supabaseUrl}/storage/v1/upload/resumable`,
          retryDelays: [0, 1000, 3000, 5000, 10000],
          chunkSize: UPLOAD_CHUNK_BYTES,
          uploadDataDuringCreation: true,
          removeFingerprintOnSuccess: true,
          metadata: {
            bucketName: "files",
            objectName: started.path,
            contentType: started.mime,
            cacheControl: "3600",
          },
          // Long uploads can outlive an access token, so read a fresh one for every request.
          onBeforeRequest: async (req) => {
            const { data } = await supabase.auth.getSession();
            req.setHeader("authorization", `Bearer ${data.session?.access_token ?? ""}`);
            req.setHeader("x-upsert", "true");
          },
          onProgress: (sent, total) =>
            patch(item.key, { progress: total ? Math.round((sent / total) * 100) : 0 }),
          onSuccess: () => resolve("done"),
          onError: (err) => resolve(friendlyError(err)),
        });
        running.current.set(item.key, { upload, settle: resolve });
        upload.findPreviousUploads().then((previous) => {
          if (previous[0]) upload.resumeFromPreviousUpload(previous[0]);
          upload.start();
        });
      });

      running.current.delete(item.key);
      if (outcome === "cancelled") return;
      if (outcome !== "done") {
        await cancelUpload(started.fileId);
        return patch(item.key, { status: "error", error: outcome, fileId: undefined });
      }

      patch(item.key, { status: "finishing", progress: 100 });
      const finished = await finishUpload(started.fileId);
      if (!finished.ok) return patch(item.key, { status: "error", error: finished.error });

      update((all) => all.filter((i) => i.key !== item.key));
      router.refresh();
    },
    [folderId, patch, router, supabaseUrl, update],
  );

  /** Works through queued files one at a time, which keeps progress honest on slow Wi-Fi. */
  async function pump() {
    if (busy.current) return;
    busy.current = true;
    try {
      for (;;) {
        const next = itemsRef.current.find((i) => i.status === "queued");
        if (!next) break;
        await runOne(next);
      }
    } finally {
      busy.current = false;
    }
  }

  function add(files: FileList | File[]) {
    const accepted: Item[] = [];
    const errors: string[] = [];
    for (const file of Array.from(files)) {
      // Quick client-side check for type and size; the server re-checks with quota.
      const check = checkUpload(file);
      if (check.ok)
        accepted.push({ key: crypto.randomUUID(), file, status: "queued", progress: 0 });
      else errors.push(check.error);
    }
    setRejected(errors);
    if (accepted.length) {
      update((all) => [...all, ...accepted]);
      void pump();
    }
  }

  function retry(item: Item) {
    patch(item.key, { status: "queued", error: undefined });
    void pump();
  }

  async function cancel(item: Item) {
    cancelled.current.add(item.key);
    update((all) => all.filter((i) => i.key !== item.key));
    const run = running.current.get(item.key);
    if (run) {
      run.settle("cancelled");
      await run.upload.abort(true);
    }
    if (item.fileId) await cancelUpload(item.fileId);
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDragging(false);
    if (e.dataTransfer.files.length) add(e.dataTransfer.files);
  }

  return (
    <div>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn(
          "flex flex-col gap-3 border-[1.5px] border-on-accent bg-accent p-4 text-on-accent sm:flex-row sm:items-center sm:justify-between lg:p-5",
          dragging && "outline-4 outline-offset-2 outline-ink",
        )}
      >
        <div>
          <p className="text-lg font-bold">{dragging ? "Drop to upload" : "Add files"}</p>
          <p className="font-mono text-xs">
            PDF, slides, docs, images, video · 50 MB each
            <span className="hidden lg:inline"> · or drop them here</span>
          </p>
        </div>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept={ACCEPT}
          className="sr-only"
          aria-label="Choose files to upload"
          onChange={(e) => {
            if (e.target.files) add(e.target.files);
            e.target.value = "";
          }}
        />
        <Button
          variant="primary"
          onClick={() => inputRef.current?.click()}
          className="bg-on-accent font-bold text-ink hover:bg-on-accent/85"
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            aria-hidden="true"
          >
            <path d="M12 4v16M4 12h16" />
          </svg>
          Choose files
        </Button>
      </div>

      <p className="mt-2 text-xs text-muted">
        PDF, PowerPoint, Word, Excel, images and video present in one click on any computer,
        animations included. Keynote and OpenDocument files can only be downloaded.
      </p>

      {rejected.length > 0 && (
        <ul role="alert" className="mt-3 flex flex-col gap-1 text-sm text-accent-text">
          {rejected.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}

      {items.length > 0 && (
        <ul aria-label="Uploads in progress" className="mt-4 border-t-[1.5px] border-ink">
          {items.map((item) => (
            <li key={item.key} className="flex flex-col gap-2 border-b border-line py-3">
              <div className="flex items-center gap-3">
                <span className="min-w-0 flex-1 truncate text-[15px]">{item.file.name}</span>
                <span className="font-mono text-xs text-muted">
                  {item.status === "queued" && "Waiting"}
                  {item.status === "uploading" &&
                    `${item.progress}% of ${formatBytes(item.file.size)}`}
                  {item.status === "finishing" && "Checking…"}
                  {item.status === "error" && "Failed"}
                </span>
                {item.status === "error" ? (
                  <Button
                    size="md"
                    variant="ghost"
                    className="h-8 px-0 text-sm"
                    onClick={() => retry(item)}
                  >
                    Retry
                  </Button>
                ) : null}
                <Button
                  size="icon"
                  variant="ghost"
                  className="size-8 no-underline"
                  aria-label={`Cancel ${item.file.name}`}
                  onClick={() => cancel(item)}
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
              </div>
              {item.status === "error" ? (
                <p className="text-sm text-accent-text">{item.error}</p>
              ) : (
                <div
                  role="progressbar"
                  aria-label={`Uploading ${item.file.name}`}
                  aria-valuenow={item.progress}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="h-1 bg-track"
                >
                  <div
                    className="h-1 bg-ink transition-[width]"
                    style={{ width: `${item.progress}%` }}
                  />
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function friendlyError(err: Error): string {
  const message = err.message ?? "";
  if (/413|too large|maximum allowed size/i.test(message))
    return "That file is over the 50 MB limit.";
  if (/415|mime|content type/i.test(message)) return "That file type isn't supported.";
  if (/403|unauthor|row-level/i.test(message))
    return "Your session expired. Reload the page and try again.";
  return "The upload stopped. Check your connection and retry.";
}
