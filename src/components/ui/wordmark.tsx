import Link from "next/link";

/**
 * The ezdeck mark: two stacked slides, the front one orange. The same drawing is the browser tab
 * icon (src/app/icon.svg).
 */
export function LogoMark({ className = "size-5" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 32 32" className={className}>
      <rect
        x="10"
        y="3"
        width="19"
        height="19"
        fill="var(--color-paper)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
      />
      <rect
        x="3"
        y="10"
        width="19"
        height="19"
        fill="var(--color-accent)"
        stroke="var(--color-ink)"
        strokeWidth="2.5"
      />
    </svg>
  );
}

/** Logo and name, linking to the home page. */
export function Wordmark() {
  return (
    <Link href="/" className="flex items-center gap-2 font-mono text-[15px] font-bold">
      <LogoMark />
      ezdeck
    </Link>
  );
}
