import { describe, expect, it } from "vitest";
import { contentSecurityPolicy, securityHeaders } from "./security-headers";

const csp = contentSecurityPolicy({ supabaseUrl: "https://abc.supabase.co" });
const directive = (name: string) =>
  csp
    .split("; ")
    .find((d) => d.startsWith(`${name} `))
    ?.slice(name.length + 1)
    .split(" ") ?? [];

describe("content security policy", () => {
  it("lets the app talk to its own Supabase project only", () => {
    expect(directive("connect-src")).toEqual([
      "'self'",
      "https://abc.supabase.co",
      "wss://abc.supabase.co",
    ]);
    expect(directive("img-src")).toContain("https://abc.supabase.co");
    expect(directive("media-src")).toContain("https://abc.supabase.co");
  });

  it("allows Microsoft's Office viewer as the only frame, and nobody may frame us", () => {
    expect(directive("frame-src")).toEqual(["https://view.officeapps.live.com"]);
    expect(directive("frame-ancestors")).toEqual(["'none'"]);
  });

  it("blocks plugins and base-tag hijacking", () => {
    expect(directive("object-src")).toEqual(["'none'"]);
    expect(directive("base-uri")).toEqual(["'self'"]);
  });

  it("lets error reports reach Sentry only when a DSN is configured", () => {
    expect(csp).not.toContain("sentry.io");
    const withSentry = contentSecurityPolicy({
      supabaseUrl: "https://abc.supabase.co",
      sentryDsn: "https://key@o123.ingest.us.sentry.io/456",
    });
    expect(withSentry).toContain(
      "connect-src 'self' https://abc.supabase.co wss://abc.supabase.co https://o123.ingest.us.sentry.io",
    );
  });

  it("only allows eval in development", () => {
    expect(directive("script-src")).not.toContain("'unsafe-eval'");
    const dev = contentSecurityPolicy({ supabaseUrl: "http://127.0.0.1:54321", dev: true });
    expect(dev).toContain("'unsafe-eval'");
    expect(dev).toContain("ws://127.0.0.1:54321");
    expect(dev).not.toContain("upgrade-insecure-requests");
    expect(csp).toContain("upgrade-insecure-requests");
  });
});

describe("security headers", () => {
  it("include the standard hardening headers", () => {
    const keys = securityHeaders({ supabaseUrl: "https://abc.supabase.co" }).map((h) => h.key);
    expect(keys).toEqual([
      "Content-Security-Policy",
      "X-Content-Type-Options",
      "X-Frame-Options",
      "Referrer-Policy",
      "Permissions-Policy",
      "Cross-Origin-Opener-Policy",
    ]);
  });
});
