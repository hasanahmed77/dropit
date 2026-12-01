"use client";

import { useEffect, useState } from "react";
import { SITE_HOST } from "@/lib/site";

type Example = { path: string; files: { name: string; kind: string }[] };

const EXAMPLES: Example[] = [
  {
    path: "maya/thesis-defense",
    files: [
      { name: "defense-slides.pptx", kind: "PPTX" },
      { name: "results.pdf", kind: "PDF" },
      { name: "prototype-demo.mp4", kind: "MP4" },
    ],
  },
  {
    path: "rafi/pitch-day",
    files: [
      { name: "pitch-deck.pptx", kind: "PPTX" },
      { name: "market-numbers.xlsx", kind: "XLSX" },
    ],
  },
  {
    path: "nadia/bio-lab-3",
    files: [
      { name: "lab-report.pdf", kind: "PDF" },
      { name: "microscope-01.jpg", kind: "JPG" },
      { name: "method-notes.docx", kind: "DOCX" },
    ],
  },
];

const TYPE_MS = 70;
const ERASE_MS = 25;
const HOLD_MS = 3200;

type Phase = "typing" | "open" | "erasing";

/**
 * The hero's right side: a browser on someone else's computer. A link types itself into the
 * address bar, the folder opens, then the next example. Decorative (the page says the same in
 * words), so it is hidden from screen readers. With reduced motion it shows the first example.
 */
export function LinkDemo() {
  const [index, setIndex] = useState(0);
  const [chars, setChars] = useState(0);
  const [phase, setPhase] = useState<Phase>("typing");
  const [still, setStill] = useState(false);
  const example = EXAMPLES[index];

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const id = setTimeout(() => setStill(reduce), 0);
    return () => clearTimeout(id);
  }, []);

  useEffect(() => {
    if (still) return;
    let t: ReturnType<typeof setTimeout>;
    if (phase === "typing") {
      t =
        chars < example.path.length
          ? setTimeout(() => setChars(chars + 1), TYPE_MS)
          : setTimeout(() => setPhase("open"), 350);
    } else if (phase === "open") {
      t = setTimeout(() => setPhase("erasing"), HOLD_MS);
    } else {
      t =
        chars > 0
          ? setTimeout(() => setChars(chars - 1), ERASE_MS)
          : setTimeout(() => {
              setIndex((index + 1) % EXAMPLES.length);
              setPhase("typing");
            }, 200);
    }
    return () => clearTimeout(t);
  }, [chars, example.path.length, index, phase, still]);

  const typed = still ? example.path : example.path.slice(0, chars);
  const open = still || phase === "open";
  const [username, slug] = example.path.split("/");

  return (
    <figure aria-hidden="true" className="w-full">
      <div className="border-[1.5px] border-ink bg-card shadow-[8px_8px_0_0_var(--color-accent)]">
        {/* Browser bar */}
        <div className="flex items-center gap-3 border-b-[1.5px] border-ink px-3 py-2.5">
          <span className="font-mono text-xs text-muted">← →</span>
          <div className="flex min-w-0 flex-1 items-center border-[1.5px] border-ink bg-paper px-3 py-1.5 font-mono text-[13px] sm:text-sm">
            <span className="truncate">
              <span className="text-muted">{SITE_HOST}/</span>
              {typed}
            </span>
            {!open ? (
              <span className="ml-px inline-block h-4 w-[2px] shrink-0 animate-[caret_1s_steps(1)_infinite] bg-ink" />
            ) : null}
          </div>
        </div>

        {/* Page */}
        <div className="relative min-h-[300px] px-5 py-6 sm:px-7">
          <div
            className={`transition-all duration-300 ${open ? "translate-y-0 opacity-100" : "translate-y-1 opacity-0"}`}
          >
            <p className="font-mono text-xs text-muted">
              {SITE_HOST}/{username}/
            </p>
            <p className="mt-1 font-mono text-3xl font-bold tracking-tight sm:text-4xl">{slug}</p>
            <ol className="mt-5 border-t-[1.5px] border-ink">
              {example.files.map((file, i) => (
                <li
                  key={file.name}
                  className="flex items-center gap-3 border-b border-line py-2.5"
                  style={{ transitionDelay: `${i * 60}ms` }}
                >
                  <span className="w-4 font-mono text-sm font-bold text-accent-text">{i + 1}</span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold sm:text-[15px]">
                    {file.name}
                  </span>
                  <span className="hidden border border-ink px-1.5 font-mono text-[10px] sm:inline">
                    {file.kind}
                  </span>
                  <span className="bg-ink px-2.5 py-1 text-xs font-semibold text-paper">
                    Present →
                  </span>
                </li>
              ))}
            </ol>
          </div>
          {!open ? (
            <p className="absolute inset-x-0 top-1/2 -translate-y-1/2 text-center font-mono text-xs text-muted">
              typing the link…
            </p>
          ) : null}
        </div>
      </div>
      <figcaption className="mt-5 font-mono text-xs text-muted">
        The lab PC. No login, no USB stick, no app to install.
      </figcaption>
    </figure>
  );
}
