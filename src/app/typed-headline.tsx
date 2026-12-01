"use client";

import { useEffect, useState } from "react";

const TYPE_MS = 55;
const LINE_PAUSE_MS = 380;
const START_DELAY_MS = 250;

/**
 * The home page headline, typed out one character at a time.
 *
 * Screen readers get the whole sentence at once (the typed copy is aria-hidden). The full text is
 * also laid out invisibly underneath, so nothing below jumps while it types. With reduced motion,
 * it simply appears.
 */
export function TypedHeadline({ lines, className }: { lines: string[]; className?: string }) {
  const total = lines.reduce((n, line) => n + line.length, 0);
  const [shown, setShown] = useState(0);
  const [skip, setSkip] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const id = setTimeout(() => setSkip(true), 0);
      return () => clearTimeout(id);
    }
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;
    const ends = lines.map((_, i) => lines.slice(0, i + 1).join("").length);
    const tick = () => {
      count += 1;
      setShown(count);
      if (count >= total) return;
      timer = setTimeout(tick, ends.includes(count) ? LINE_PAUSE_MS : TYPE_MS);
    };
    timer = setTimeout(tick, START_DELAY_MS);
    return () => clearTimeout(timer);
  }, [lines, total]);

  const done = skip || shown >= total;
  const typedCount = skip ? total : shown;
  // How much of each line is typed so far, and which line the caret sits on.
  const starts = lines.map((_, i) => lines.slice(0, i).join("").length);
  const parts = lines.map((line, i) => line.slice(0, Math.max(0, typedCount - starts[i])));
  const caretLine = done
    ? lines.length - 1
    : Math.max(
        0,
        starts.findLastIndex((start) => start <= Math.max(0, typedCount - 1)),
      );

  return (
    <h1 className={className}>
      <span className="sr-only">{lines.join(" ")}</span>
      <span aria-hidden="true" className="relative block">
        {/* Invisible full text: holds the final size. */}
        <span className="invisible block">
          {lines.map((line) => (
            <span key={line} className="block sm:whitespace-nowrap">
              {line}
            </span>
          ))}
        </span>
        <span className="absolute inset-0 block">
          {lines.map((line, i) => (
            <span key={line} className="block sm:whitespace-nowrap">
              {i === lines.length - 1 ? <Accent text={parts[i]} /> : parts[i]}
              {i === caretLine ? (
                <span className="ml-[0.04em] inline-block h-[0.82em] w-[0.09em] translate-y-[0.08em] animate-[caret_1s_steps(1)_infinite] bg-accent align-baseline motion-reduce:hidden" />
              ) : null}
            </span>
          ))}
        </span>
      </span>
    </h1>
  );
}

/** The last line's final word, underlined in orange once it's typed. */
function Accent({ text }: { text: string }) {
  const space = text.lastIndexOf(" ");
  if (space < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, space + 1)}
      <span className="underline decoration-accent decoration-[0.09em] underline-offset-[0.1em]">
        {text.slice(space + 1)}
      </span>
    </>
  );
}
