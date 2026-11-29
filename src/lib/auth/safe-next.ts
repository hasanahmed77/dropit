/**
 * Validates a post-login redirect target so `?next=` can't be used as an open redirect.
 * Only same-origin, absolute paths are allowed; anything else falls back to the dashboard.
 */
export function safeNext(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next) return fallback;
  // Must be a path, not a protocol-relative URL (//evil.com) or a backslash trick (/\evil.com).
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  try {
    const url = new URL(next, "http://internal.invalid");
    if (url.origin !== "http://internal.invalid") return fallback;
    return url.pathname + url.search + url.hash;
  } catch {
    return fallback;
  }
}
