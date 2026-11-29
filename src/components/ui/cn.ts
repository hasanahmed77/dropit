import { twMerge } from "tailwind-merge";

/**
 * Joins class names, skipping falsy values. Later Tailwind classes win over conflicting earlier
 * ones ("px-4 px-0" → "px-0"), so a className passed to a component reliably overrides defaults.
 */
export function cn(...parts: Array<string | false | null | undefined>): string {
  return twMerge(parts.filter(Boolean).join(" "));
}
