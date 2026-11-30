"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";

/**
 * Renders a PDF one page at a time, sized to fit the screen, like slides.
 * ← → / Space / PageUp PageDown change pages; clicking the left or right half does too.
 * Past the last page (or before the first) it hands over to the next/previous file.
 */
export function PdfDeck({
  url,
  onBeforeFirst,
  onAfterLast,
}: {
  url: string;
  onBeforeFirst: () => void;
  onAfterLast: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const task = useRef<RenderTask | null>(null);
  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });

  // Load pdf.js lazily (it's big) and open the document.
  useEffect(() => {
    let cancelled = false;
    let loading: { destroy: () => Promise<void> } | null = null;
    (async () => {
      try {
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          "pdfjs-dist/build/pdf.worker.min.mjs",
          import.meta.url,
        ).toString();
        const task = pdfjs.getDocument({ url });
        loading = task;
        const loaded = await task.promise;
        if (!cancelled) setDoc(loaded);
      } catch {
        if (!cancelled) setError("This PDF couldn't be opened. Try downloading it instead.");
      }
    })();
    return () => {
      cancelled = true;
      void loading?.destroy(); // also frees the document and its worker
    };
  }, [url]);

  // Track the available space so pages fit the screen, including after full screen toggles.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) => {
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height });
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Render the current page to fit, sharp on high-DPI screens.
  useEffect(() => {
    if (!doc || !canvas.current || size.w === 0) return;
    let cancelled = false;
    (async () => {
      const pdfPage = await doc.getPage(page);
      if (cancelled || !canvas.current) return;
      const base = pdfPage.getViewport({ scale: 1 });
      const scale = Math.min(size.w / base.width, size.h / base.height);
      const dpr = window.devicePixelRatio || 1;
      const viewport = pdfPage.getViewport({ scale: scale * dpr });
      const el = canvas.current;
      el.width = Math.floor(viewport.width);
      el.height = Math.floor(viewport.height);
      el.style.width = `${Math.floor(viewport.width / dpr)}px`;
      el.style.height = `${Math.floor(viewport.height / dpr)}px`;
      task.current?.cancel();
      task.current = pdfPage.render({ canvas: el, viewport });
      try {
        await task.current.promise;
      } catch {
        // Cancelled by a newer render; ignore.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [doc, page, size]);

  const total = doc?.numPages ?? 0;
  const next = useCallback(() => {
    if (!total) return;
    if (page < total) setPage(page + 1);
    else onAfterLast();
  }, [onAfterLast, page, total]);
  const prev = useCallback(() => {
    if (page > 1) setPage(page - 1);
    else onBeforeFirst();
  }, [onBeforeFirst, page]);

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (["ArrowRight", "ArrowDown", "PageDown", " "].includes(e.key)) {
        e.preventDefault();
        next();
      } else if (["ArrowLeft", "ArrowUp", "PageUp"].includes(e.key)) {
        e.preventDefault();
        prev();
      } else if (e.key === "Home") setPage(1);
      else if (e.key === "End" && total) setPage(total);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [next, prev, total]);

  if (error) return <p className="px-6 text-center text-paper/80">{error}</p>;

  return (
    <div ref={box} className="absolute inset-0 flex items-center justify-center p-4">
      {!doc ? <p className="font-mono text-sm text-paper/60">Opening PDF…</p> : null}
      <canvas
        ref={canvas}
        aria-label={total ? `Page ${page} of ${total}` : "PDF page"}
        role="img"
        className={doc ? "bg-white shadow-none" : "hidden"}
      />
      {/* Click zones: left half back, right half forward. */}
      <button
        type="button"
        aria-label="Previous page"
        onClick={prev}
        className="absolute inset-y-0 left-0 w-1/2 cursor-w-resize"
      />
      <button
        type="button"
        aria-label="Next page"
        onClick={next}
        className="absolute inset-y-0 right-0 w-1/2 cursor-e-resize"
      />
      {total ? (
        <p
          aria-live="polite"
          className="pointer-events-none absolute right-4 bottom-3 font-mono text-xs text-paper/60"
        >
          {page} / {total}
        </p>
      ) : null}
    </div>
  );
}
