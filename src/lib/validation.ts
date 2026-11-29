import { z } from "zod";

/**
 * Mirrors the rules in supabase/migrations/20261130000000_profiles_and_folders.sql.
 * The database is the source of truth; these give instant, friendly feedback.
 */
export const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "about", "account", "admin", "api", "app", "assets", "auth", "blog", "dashboard", "docs",
  "ezdeck", "favicon", "help", "login", "logout", "new", "onboarding", "privacy", "public",
  "report", "root", "settings", "signin", "signout", "signup", "static", "status", "support",
  "system", "terms", "u", "www",
]); // prettier-ignore

const SLUG_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const SLUG_HELP = "Use a–z, 0–9 and single hyphens, with no hyphen at the start or end.";

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(3, "At least 3 characters.")
  .max(20, "20 characters at most.")
  .regex(SLUG_PATTERN, SLUG_HELP)
  .refine((name) => !RESERVED_USERNAMES.has(name), "That name is reserved. Try another.");

export const folderSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .min(1, "Give your folder a name.")
  .max(40, "40 characters at most.")
  .regex(SLUG_PATTERN, SLUG_HELP);

/** Turns free text ("OS Final Presentation") into a valid slug ("os-final-presentation"). */
export function toSlug(input: string, maxLength = 40): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "") // strip accents left by NFKD
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, maxLength)
    .replace(/-+$/g, "");
}

/**
 * Like toSlug, but keeps one trailing hyphen so you can keep typing ("cse " → "cse-", then "cse-3").
 * Run toSlug on blur/submit to drop a leftover trailing hyphen.
 */
export function slugifyWhileTyping(input: string, maxLength = 40): string {
  const trailing = /[^a-z0-9]$/i.test(input) && toSlug(input, maxLength).length > 0;
  const slug = toSlug(input, maxLength);
  return trailing && slug.length < maxLength ? `${slug}-` : slug;
}

/** First validation message for a value, or null when it's valid. */
export function firstError(schema: z.ZodType, value: unknown): string | null {
  const result = schema.safeParse(value);
  return result.success ? null : (result.error.issues[0]?.message ?? "Invalid value.");
}
