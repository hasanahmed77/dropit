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

  // Clicking anything on our page takes the keys back from an Office deck (office-deck.tsx), and
  // they can't be handed back. So the full screen buttons act on mouse down and cancel the press,
  // which keeps focus where it was. Keyboard presses (no mouse down) still come through onClick.
  const fullscreenButton = {
    onMouseDown: (e: React.MouseEvent) => {
      if (e.button !== 0) return;
      e.preventDefault();
      toggleFullscreen();
    },
    onClick: (e: React.MouseEvent) => {
      if (e.detail === 0) toggleFullscreen();
    },
  };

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
        <a href={downloadHref} className="font-mono text-xs text-paper/70 hover:text-paper">
          Download
        </a>
        {file.kind !== "other" ? (
          <button
            type="button"
            {...fullscreenButton}
            aria-label={fullscreen ? "Exit full screen" : "Full screen"}
            title={fullscreen ? "Exit full screen" : "Full screen"}
            className="grid size-8 cursor-pointer place-items-center border border-paper/40 hover:bg-paper/10"
          >
            <FullscreenIcon exit={fullscreen} />
          </button>
        ) : null}
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center">
        {fullscreen ? (
          <button
            type="button"
            {...fullscreenButton}
            aria-label="Exit full screen"
            title="Exit full screen (Esc)"
            className="absolute right-3 top-3 z-10 grid size-8 cursor-pointer place-items-center bg-ink/60 text-paper opacity-40 transition-opacity hover:opacity-100 focus-visible:opacity-100"
          >
            <FullscreenIcon exit />
          </button>
        ) : null}
        {file.kind === "pdf" && url ? (
          <PdfDeck url={url} onBeforeFirst={prevFile} onAfterLast={nextFile} />
        ) : file.kind === "image" && url ? (
          // eslint-disable-next-line @next/next/no-img-element -- signed, short-lived URL; no optimizer
          <img src={url} alt={file.name} className="max-h-full max-w-full object-contain" />
        ) : file.kind === "video" && url ? (
          <video src={url} controls autoPlay className="max-h-full max-w-full" />
        ) : file.kind === "office" && url ? (
          <OfficeDeck url={url} name={file.name} />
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

/** Four corners pointing out (enter) or in (exit). */
function FullscreenIcon({ exit }: { exit: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 16"
      className="size-4 fill-none stroke-current"
      strokeWidth={1.5}
      strokeLinecap="square"
    >
      {exit ? (
        <path d="M6 2v4H2M10 2v4h4M6 14v-4H2M10 14v-4h4" />
      ) : (
        <path d="M2 6V2h4M14 6V2h-4M2 10v4h4M14 10v4h-4" />
      )}
    </svg>
  );
}
