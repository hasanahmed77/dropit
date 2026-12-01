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
 * only reach the slides after one real click inside them, and from then on every key goes to
 * Microsoft: ours (F for full screen) can't be heard.
 *
 * A click on the slide counts as "next" in PowerPoint, so starting there would skip slide 1. A
 * click on the viewer's status bar gives focus without moving. So until the deck has focus, a
 * shield catches clicks on the slide (and on the slide counter in the middle of the bar, which
 * keeps arrow keys to itself) and on the bar's other controls, and a strip over the status bar, which clicks pass through, says
 * where to click. That click also opens full screen (onStart), since F can't be pressed after it.
 *
 * Microsoft sends no signal when the slides have loaded, so the hint stays hidden until someone
 * moves over the deck, clicks it or presses a key, rather than sitting on the loading screen.
 *
 * Only for presentations on devices with a mouse: Word and Excel scroll, and touch screens swipe.
 */
export function OfficeDeck({
  url,
  name,
  onStart,
}: {
  url: string;
  name: string;
  onStart?: () => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [active, setActive] = useState(false);
  const [hint, setHint] = useState(false);
  const [flash, setFlash] = useState(0);
  const mouse = useSyncExternalStore(
    subscribePointer,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
  const slides = /\.pptx?$/i.test(name);
  const guard = slides && mouse && !active;
  const start = useRef(onStart);
  useEffect(() => {
    start.current = onStart;
  }, [onStart]);

  useEffect(() => {
    // When focus moves into the viewer, our window blurs and the iframe becomes the active element.
    const onBlur = () => {
      setTimeout(() => {
        if (document.activeElement !== frame.current) return;
        setActive(true);
        // The click that got us here counts as a user gesture, so full screen is allowed.
        start.current?.();
      }, 0);
    };
    const onFocus = () => setActive(false); // clicked back out onto our page
    // Keys pressed before the click would otherwise do nothing visible: point at the bar instead.
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowLeft", "PageDown", "PageUp", " "].includes(e.key)) {
        e.preventDefault();
        nudge();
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

  function nudge() {
    setHint(true);
    setFlash((n) => n + 1);
  }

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
            onClick={nudge}
            onPointerMove={() => setHint(true)}
            className="absolute inset-x-0 top-0"
            style={{ bottom: STATUS_BAR }}
          />
          {/* The bar's own controls (logo link, ‹ counter ›, menu and full screen) stay covered:
              only its empty stretches start the deck. */}
          {["left-0 w-12", "left-1/2 w-48 -translate-x-1/2", "right-0 w-24"].map((place) => (
            <div
              key={place}
              aria-hidden
              onClick={nudge}
              className={`absolute bottom-0 ${place}`}
              style={{ height: STATUS_BAR }}
            />
          ))}
          {hint ? (
            // pointer-events-none: the click lands on Microsoft's status bar underneath.
            <p
              key={flash}
              aria-live="polite"
              style={{ height: STATUS_BAR }}
              className={`pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-center gap-3 bg-ink font-mono text-[11px] text-paper/75 ${
                flash ? "animate-[hint-flash_1.6s_ease-out]" : "animate-[hint-in_0.4s_ease-out]"
              }`}
            >
              <span>Click here to start presenting</span>
              <span className="hidden opacity-70 sm:inline">opens full screen · ← → to move</span>
            </p>
          ) : null}
        </>
      ) : null}
    </>
  );
}
