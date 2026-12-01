"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { officeViewerUrl } from "@/lib/files";

/** Height of the status bar ("Slide 1 of 9") at the bottom of Microsoft's slide viewer. */
const STATUS_BAR = 23;

const FINE_POINTER = "(pointer: fine)";
function subscribePointer(onChange: () => void) {
  const query = window.matchMedia(FINE_POINTER);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Microsoft's Office viewer (ADR 0004). Its slides live in a frame nested inside the one we embed,
 * and browsers don't let a page move keyboard focus into another site's nested frame. So arrow keys
 * only reach the slides after one real click inside them.
 *
 * A click on the slide counts as "next" in PowerPoint, so the first click would skip slide 1. A
 * click on the viewer's status bar gives focus without moving. So until the deck has focus, a
 * shield stops clicks on the slide, and a band over the status bar (which clicks pass through) asks
 * for the click there. The counter in the middle of the bar keeps arrow keys to itself, so the
 * shield covers that too.
 *
 * Only for presentations on devices with a mouse: Word and Excel scroll rather than step, and on
 * touch screens people swipe.
 */
export function OfficeDeck({ url, name }: { url: string; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [active, setActive] = useState(false);
  const [nudge, setNudge] = useState(0);
  const mouse = useSyncExternalStore(
    subscribePointer,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
  const slides = /\.pptx?$/i.test(name);

  useEffect(() => {
    // When focus moves into the viewer, our window blurs and the iframe becomes the active element.
    const onBlur = () => {
      setTimeout(() => {
        if (document.activeElement === frame.current) setActive(true);
      }, 0);
    };
    const onFocus = () => setActive(false); // clicked back out onto our page
    // Keys pressed before the click would otherwise do nothing visible: pulse the prompt instead.
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowLeft", "PageDown", "PageUp", " "].includes(e.key)) {
        e.preventDefault();
        setNudge((n) => n + 1);
      }
    };
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", onFocus);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", onFocus);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const guard = slides && mouse && !active;
  const pulse = () => setNudge((n) => n + 1);

  return (
    <>
      <iframe
        ref={frame}
        src={officeViewerUrl(url)}
        title={`${name}, shown by Microsoft's Office viewer`}
        allow="fullscreen; autoplay"
        allowFullScreen
        referrerPolicy="no-referrer"
        className="absolute inset-0 h-full w-full border-0 bg-white"
      />
      {guard ? (
        <>
          {/* Clicks on the slide would skip to slide 2: catch them and point at the bar instead. */}
          <div
            aria-hidden
            onClick={pulse}
            className="absolute inset-x-0 top-0"
            style={{ bottom: STATUS_BAR }}
          />
          <div
            aria-hidden
            onClick={pulse}
            className="absolute bottom-0 left-1/2 w-40 -translate-x-1/2"
            style={{ height: STATUS_BAR }}
          />
          {/* pointer-events-none: the click lands on Microsoft's status bar underneath. */}
          <p
            key={nudge}
            aria-live="polite"
            style={{ height: STATUS_BAR }}
            className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-center gap-2 bg-accent px-3 font-mono text-xs text-ink ${nudge ? "animate-[pulse_0.6s_ease-in-out_2]" : ""}`}
          >
            <span className="font-bold">Click this bar to start</span>
            <span className="hidden sm:inline">then ← → for slides and animations</span>
          </p>
        </>
      ) : null}
    </>
  );
}
