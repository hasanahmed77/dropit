"use client";

import { useEffect, useRef, useState, useSyncExternalStore, type CSSProperties } from "react";
import { officeViewerUrl } from "@/lib/files";

/** Height of the status bar ("Slide 1 of 9") at the bottom of Microsoft's slide viewer. */
const STATUS_BAR = 23;
/** The START button. Its height is what the status bar is scaled up to. */
const BUTTON = { w: 208, h: 64 };
/** The bar's own controls: a logo link on the left, ‹ counter › in the middle. */
const BAR_LOGO = 48;
const BAR_COUNTER = 96;
/** How long after Microsoft's slide frame appears before START unlocks (see below). */
const READY_GRACE = 2500;

const FINE_POINTER = "(pointer: fine)";
function subscribePointer(onChange: () => void) {
  const query = window.matchMedia(FINE_POINTER);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/**
 * Where to put the iframe so an empty stretch of Microsoft's status bar sits right under the
 * START button, scaled up to the button's height.
 */
export function startTransform(width: number, height: number) {
  const scale = BUTTON.h / STATUS_BAR;
  // Middle of the empty stretch between the logo and the counter, halfway down the bar.
  const x = (BAR_LOGO + (width / 2 - BAR_COUNTER)) / 2;
  const y = height - STATUS_BAR / 2;
  return { scale, x: width / 2 - scale * x, y: height / 2 - scale * y };
}

/** Click shields around the START button: everything but the button itself. */
const SHIELDS: CSSProperties[] = [
  { left: 0, right: 0, top: 0, height: `calc(50% - ${BUTTON.h / 2}px)` },
  { left: 0, right: 0, bottom: 0, height: `calc(50% - ${BUTTON.h / 2}px)` },
  {
    left: 0,
    top: `calc(50% - ${BUTTON.h / 2}px)`,
    width: `calc(50% - ${BUTTON.w / 2}px)`,
    height: BUTTON.h,
  },
  {
    right: 0,
    top: `calc(50% - ${BUTTON.h / 2}px)`,
    width: `calc(50% - ${BUTTON.w / 2}px)`,
    height: BUTTON.h,
  },
];

/**
 * Microsoft's Office viewer (ADR 0004).
 *
 * Its slides live in a frame nested inside the one we embed, and browsers only hand keyboard focus
 * to another site's nested frame after a real click inside it. A click on the slide counts as
 * "next" in PowerPoint, and nothing on our page can pass focus in. A click on the viewer's status
 * bar gives focus without moving the slide, so that is what START really is:
 *
 * - Until the deck has the keys, the stage is black, with a START button in the middle.
 * - Behind the button, the iframe is moved and scaled so an empty stretch of the status bar fills
 *   the button exactly. The button ignores the pointer, so the click lands on the bar.
 * - Everywhere else, shields catch clicks (they would skip slide 1) and pulse the button.
 * - Once the deck has focus, the iframe snaps back and ← → go to PowerPoint, animations included.
 *   Clicking back onto our page (the full screen button, say) takes the keys back, so START
 *   returns.
 *
 * Microsoft sends no "loaded" signal, and nothing our page can see changes when the slide picture
 * arrives (measured with slowed-down image requests: frame counts stay put, no messages, and other
 * sites' network activity is hidden). The closest signal is frame counts, readable across origins:
 * Microsoft's slide frame making its own child frame. On a normal connection the slide is drawn
 * about half a second later, so START unlocks READY_GRACE after it. On a very slow connection the
 * slide can still be fetching after START; the arrows work as soon as it appears.
 *
 * Only for presentations on devices with a mouse: Word and Excel scroll, and touch screens swipe.
 */
export function OfficeDeck({ url, name }: { url: string; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(false);
  const [ready, setReady] = useState(false);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [nudge, setNudge] = useState(0);
  const mouse = useSyncExternalStore(
    subscribePointer,
    () => window.matchMedia(FINE_POINTER).matches,
    () => false,
  );
  const slides = /\.pptx?$/i.test(name);
  const guard = slides && mouse && !active;

  useEffect(() => {
    // When focus moves into the viewer, our window blurs and the iframe becomes the active element.
    const onBlur = () => {
      setTimeout(() => {
        if (document.activeElement === frame.current) setActive(true);
      }, 0);
    };
    const onFocus = () => setActive(false); // back on our page: the deck lost the keys
    // Keys pressed before START would otherwise do nothing visible: pulse the button instead.
    const onKey = (e: KeyboardEvent) => {
      if (["ArrowRight", "ArrowLeft", "PageDown", "PageUp", " ", "Enter"].includes(e.key)) {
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

  // Size of the stage, to line the status bar up with the button.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Ready once Microsoft's slide frame has made its own child frame (counted across origins).
  useEffect(() => {
    if (!slides) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const poll = setInterval(() => {
      try {
        if ((frame.current?.contentWindow?.frames[0]?.frames.length ?? 0) > 0) {
          clearInterval(poll);
          wait = setTimeout(() => setReady(true), READY_GRACE);
        }
      } catch {
        // Not there yet.
      }
    }, 250);
    return () => {
      clearInterval(poll);
      clearTimeout(wait);
    };
  }, [slides]);

  const place = guard && ready && size ? startTransform(size.w, size.h) : null;
  const pulse = () => setNudge((n) => n + 1);

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden">
      <iframe
        ref={frame}
        src={officeViewerUrl(url)}
        title={`${name}, shown by Microsoft's Office viewer`}
        allow="fullscreen; autoplay"
        allowFullScreen
        referrerPolicy="no-referrer"
        style={
          place
            ? {
                transform: `translate(${place.x}px, ${place.y}px) scale(${place.scale})`,
                transformOrigin: "0 0",
              }
            : undefined
        }
        className="absolute inset-0 h-full w-full border-0 bg-white"
      />
      {guard ? (
        <>
          {/* Black out the deck (it sits moved and scaled behind the button). */}
          <div aria-hidden className="pointer-events-none absolute inset-0 bg-black" />
          {/* Catch every click except on the button (and on it too, until the slides are ready). */}
          {(place ? SHIELDS : [{ inset: 0 }]).map((style, i) => (
            <div key={i} aria-hidden onClick={pulse} className="absolute" style={style} />
          ))}
          {/* pointer-events-none: the click goes through to Microsoft's status bar underneath. */}
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
            <span
              key={nudge}
              aria-live="polite"
              style={{ width: BUTTON.w, height: BUTTON.h }}
              className={`flex items-center justify-center gap-3 border-[1.5px] border-on-accent bg-accent text-xl font-bold tracking-widest text-on-accent shadow-[4px_4px_0_0_#3a3a3a] ${
                place ? "" : "opacity-60"
              } ${nudge ? "animate-[pulse_0.6s_ease-in-out_2]" : ""}`}
            >
              {place ? (
                <>
                  <svg aria-hidden viewBox="0 0 16 16" className="size-4 fill-current">
                    <path d="M4 2.5v11l9-5.5z" />
                  </svg>
                  START
                </>
              ) : (
                "Loading…"
              )}
            </span>
          </div>
          <p
            className="pointer-events-none absolute inset-x-0 font-mono text-xs text-ink/70 text-center"
            style={{ top: `calc(50% + ${BUTTON.h / 2 + 16}px)` }}
          >
            {place ? "then ← → for slides and animations" : "Getting the slides from Microsoft"}
          </p>
        </>
      ) : null}
    </div>
  );
}
