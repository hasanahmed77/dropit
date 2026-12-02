/**
 * Q-03: browser errors go to Sentry only when NEXT_PUBLIC_SENTRY_DSN is set. The SDK is imported
 * lazily, so with no DSN visitors don't download it at all.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

if (dsn) {
  void import("@sentry/nextjs").then((Sentry) =>
    Sentry.init({
      dsn,
      environment: process.env.NEXT_PUBLIC_VERCEL_ENV ?? process.env.NODE_ENV,
      tracesSampleRate: 0,
      // Visitors are anonymous: no user info, cookies, headers, bodies or query strings (signed
      // links keep their signatures there).
      dataCollection: {
        userInfo: false,
        cookies: false,
        httpHeaders: false,
        httpBodies: [],
        urlQueryParams: false,
      },
    }),
  );
}
