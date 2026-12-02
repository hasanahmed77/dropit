import type { Instrumentation } from "next";
import { log, safePath } from "@/lib/log";

/**
 * Q-03: server observability. Every unhandled server error (render, route handler, server action,
 * proxy) is logged once as structured JSON. If NEXT_PUBLIC_SENTRY_DSN is set it also goes to
 * Sentry; without a DSN, Sentry is never loaded.
 */
const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN;

export async function register() {
  if (!dsn) return;
  const Sentry = await import("@sentry/nextjs");
  Sentry.init({
    dsn,
    environment: process.env.VERCEL_ENV ?? process.env.NODE_ENV,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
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
  });
}

export const onRequestError: Instrumentation.onRequestError = async (error, request, context) => {
  log.error("request_failed", error, {
    method: request.method,
    path: safePath(request.path),
    route: context.routePath,
    routeType: context.routeType,
  });
  if (dsn) {
    const Sentry = await import("@sentry/nextjs");
    // Same scrubbing as the log line: no query string, no headers (cookies, auth).
    Sentry.captureRequestError(
      error,
      { ...request, path: safePath(request.path), headers: {} },
      context,
    );
  }
};
