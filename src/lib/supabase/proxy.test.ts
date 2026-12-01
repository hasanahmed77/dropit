import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env", () => ({
  env: { NEXT_PUBLIC_SUPABASE_URL: "http://localhost", NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k" },
}));

const { isProtectedPath } = await import("./proxy");

describe("isProtectedPath", () => {
  it.each(["/dashboard", "/dashboard/cse327", "/onboarding", "/admin"])("protects %s", (p) => {
    expect(isProtectedPath(p)).toBe(true);
  });

  it.each(["/", "/mustakim/cse327", "/dashboards", "/auth/callback"])("leaves %s public", (p) => {
    expect(isProtectedPath(p)).toBe(false);
  });
});
