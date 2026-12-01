"use client";

import { useEffect, useRef, useState } from "react";
import { officeViewerUrl } from "@/lib/files";

/**
 * Microsoft's Office viewer (ADR 0004). Its slides live in a frame nested inside the one we embed,
 * and browsers don't let a page move keyboard focus into another site's nested frame. So arrow keys
 * only reach the slides after one real click inside them. This shows a prompt for that click that
 * lets the click pass straight through, and hides it the moment the viewer has focus.
 */
export function OfficeDeck({ url, name }: { url: string; name: string }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState(false);
  const [nudge, setNudge] = useState(0);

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

  return (
    <>
      <iframe
        ref={frame}
        src={officeViewerUrl(url)}
        title={`${name}, shown by Microsoft's Office viewer`}
        allow="fullscreen; autoplay"
        allowFullScreen
        referrerPolicy="no-referrer"
        onLoad={() => setLoaded(true)}
        className="absolute inset-0 h-full w-full border-0 bg-white"
      />
      {!active ? (
        // pointer-events-none: the click lands on the slides underneath, which is what gives them
        // keyboard focus.
        <div
          aria-live="polite"
          className="pointer-events-none absolute inset-x-0 top-1/2 flex -translate-y-1/2 justify-center"
        >
          <p
            key={nudge}
            className={`border-[1.5px] border-ink bg-accent px-6 py-4 text-center text-ink ${nudge ? "animate-[pulse_0.6s_ease-in-out_2]" : ""}`}
          >
            <span className="block text-xl font-bold">
              {loaded ? "Click the slide to start" : "Opening slides…"}
            </span>
            <span className="mt-1 block font-mono text-xs">
              then use ← → to move through slides and animations
            </span>
          </p>
        </div>
      ) : null}
    </>
  );
}
