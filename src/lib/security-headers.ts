/**
 * S-03: security headers for every response (wired up in next.config.ts).
 *
 * The Content Security Policy allows only what the app really loads:
 * - our own scripts and styles. Next.js inlines small bootstrap scripts, so scripts use
 *   'unsafe-inline' rather than nonces, which would make every page render dynamically and lose
 *   the prefetched static shell;
 * - Supabase (data, uploads, signed file URLs for pdf.js, images and video);
 * - Microsoft's Office viewer, as the only allowed frame;
 * - nobody may frame us (no clickjacking).
 * form-action is left unset: Google sign-in redirects through Supabase and Google after a form
 * post, and Chrome applies form-action to every hop.
 */
export function contentSecurityPolicy({
  supabaseUrl,
  sentryDsn,
  dev = false,
}: {
  supabaseUrl: string;
  /** When set, the browser may send error reports to this DSN's ingest host (Q-03). */
  sentryDsn?: string;
  dev?: boolean;
}): string {
  const supabase = new URL(supabaseUrl).origin;
  const sentry = sentryDsn ? [new URL(sentryDsn).origin] : [];
  const supabaseWs = supabase.replace(/^http/, "ws");
  const directives: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'unsafe-eval' only in development (React Fast Refresh); 'wasm-unsafe-eval' for pdf.js decoders.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      "'wasm-unsafe-eval'",
      ...(dev ? ["'unsafe-eval'"] : []),
    ],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", supabase],
    "media-src": ["'self'", "blob:", supabase],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", supabase, supabaseWs, ...sentry],
    "worker-src": ["'self'", "blob:"],
    "frame-src": ["https://view.officeapps.live.com"],
    "frame-ancestors": ["'none'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
  };
  const policy = Object.entries(directives).map(([k, v]) => `${k} ${v.join(" ")}`);
  if (!dev) policy.push("upgrade-insecure-requests");
  return policy.join("; ");
}

export function securityHeaders(options: {
  supabaseUrl: string;
  sentryDsn?: string;
  dev?: boolean;
}) {
  return [
    { key: "Content-Security-Policy", value: contentSecurityPolicy(options) },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()",
    },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
