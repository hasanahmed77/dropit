"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { buttonStyles } from "@/components/ui";
import type { FileKind } from "@/lib/files";
import { OfficeDeck } from "./office-deck";
import { PdfDeck } from "./pdf-deck";

type Props = {
  base: string;
  slug: string;
  n: number;
  total: number;
  file: { name: string; kind: FileKind; label: string };
  url: string | null;
  downloadHref: string;
};

/**
 * Full-screen presenting. Keys: ← → / Space / PageUp PageDown move through pages (and on to the
 * next file at the end), 1–9 jump to a file, F toggles full screen, Esc goes back to the folder.
 */
export function PresentView({ base, slug, n, total, file, url, downloadHref }: Props) {
  const router = useRouter();
  const stage = useRef<HTMLDivElement>(null);
  const [fullscreen, setFullscreen] = useState(false);

  const goFile = useCallback(
    (target: number) => {
      if (target >= 1 && target <= total && target !== n) router.push(`${base}/${target}`);
    },
    [base, n, router, total],
  );
  const prevFile = useCallback(() => goFile(n - 1), [goFile, n]);
  const nextFile = useCallback(() => goFile(n + 1), [goFile, n]);

  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void stage.current?.requestFullscreen();
  }, []);

  // Starting an Office deck hands every key to Microsoft's viewer, F included, so it goes full
  // screen at the same time (office-deck.tsx).
  const enterFullscreen = useCallback(() => {
    if (!document.fullscreenElement) stage.current?.requestFullscreen().catch(() => {});
  }, []);

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  // File-level keys. Page keys for PDFs are handled by PdfDeck, which calls prev/next at the ends.
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const digit = Number(e.key);
      if (Number.isInteger(digit) && digit >= 1 && digit <= 9) return goFile(digit);
      if (e.key === "f" || e.key === "F") return toggleFullscreen();
      if (e.key === "Escape" && !document.fullscreenElement) return router.push(base);
      // PDFs handle their own page keys; Office files are driven inside Microsoft's viewer.
      if (file.kind !== "pdf" && file.kind !== "office") {
        if (["ArrowRight", "PageDown", " "].includes(e.key)) {
          e.preventDefault();
          nextFile();
        } else if (["ArrowLeft", "PageUp"].includes(e.key)) {
          e.preventDefault();
          prevFile();
        }
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [base, file.kind, goFile, nextFile, prevFile, router, toggleFullscreen]);

  return (
    <div ref={stage} className="flex min-h-dvh flex-1 flex-col bg-ink text-paper">
      <div
        className={`flex h-12 shrink-0 items-center gap-4 border-b border-paper/20 px-4 lg:px-6 ${fullscreen ? "hidden" : ""}`}
      >
        <Link href={base} className="font-mono text-sm text-paper/70 hover:text-paper">
          ← {slug}
        </Link>
        <span className="min-w-0 flex-1 truncate text-sm">
          {total > 1 ? (
            <span className="font-mono text-paper/60">
              File {n} of {total} ·{" "}
            </span>
          ) : null}
          {file.name}
        </span>
        {file.kind === "office" && /\.pptx?$/i.test(file.name) ? (
          <span className="hidden font-mono text-xs text-paper/60 lg:inline">
            Click the strip under the slides to start · Esc leaves full screen
          </span>
        ) : null}
        <a href={downloadHref} className="font-mono text-xs text-paper/70 hover:text-paper">
          Download
        </a>
        {file.kind !== "other" ? (
          <button
            type="button"
            onClick={toggleFullscreen}
            className="cursor-pointer border border-paper/40 px-3 py-1 font-mono text-xs hover:bg-paper/10"
          >
            Full screen <span className="text-paper/60">F</span>
          </button>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {file.kind === "pdf" && url ? (
          <PdfDeck url={url} onBeforeFirst={prevFile} onAfterLast={nextFile} />
        ) : file.kind === "image" && url ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL; no optimizer
          <img src={url} alt={file.name} className="max-h-full max-w-full object-contain" />
        ) : file.kind === "video" && url ? (
          <video src={url} controls autoPlay className="max-h-full max-w-full" />
        ) : file.kind === "office" && url ? (
          <OfficeDeck url={url} name={file.name} onStart={enterFullscreen} />
        ) : (
          <div className="max-w-md px-6 text-center">
            <p className="font-mono text-sm text-paper/60">{file.label}</p>
            <p className="mt-2 text-2xl font-bold">{file.name}</p>
            <p className="mt-3 text-paper/70">
              Keynote and OpenDocument files can&apos;t be shown in the browser. Download it and
              open it in Keynote or LibreOffice.
            </p>
            <a
              href={downloadHref}
              className={buttonStyles({ variant: "accent", size: "lg", className: "mt-6" })}
            >
              Download {file.label}
            </a>
          </div>
        )}
      </div>
    </div>
  );
}
