import { z } from "zod";

// Public values are inlined at build time, so they must be read with literal property access.
const publicEnv = z
  .object({
    NEXT_PUBLIC_SUPABASE_URL: z.url(),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: z.string().min(1),
    NEXT_PUBLIC_SITE_URL: z.url().default("http://localhost:3000"),
  })
  .parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
  });

export const env = publicEnv;

/** The email+password test login is for local dev and E2E only, never production. */
export function testLoginEnabled(): boolean {
  return process.env.ENABLE_TEST_LOGIN === "true" && process.env.VERCEL_ENV !== "production";
}
