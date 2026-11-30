const DAY = 24 * 60 * 60 * 1000;

/** "Keep for" choices. The database caps expiry at 120 days from now (a semester). */
export const KEEP_FOR = [
  { value: "7d", label: "7 days", days: 7 },
  { value: "30d", label: "30 days", days: 30 },
  { value: "semester", label: "Semester", days: 120 },
] as const;

export type KeepFor = (typeof KEEP_FOR)[number]["value"];

export function isKeepFor(value: string): value is KeepFor {
  return KEEP_FOR.some((k) => k.value === value);
}

export function expiryFor(keepFor: KeepFor, now: Date = new Date()): Date {
  const days = KEEP_FOR.find((k) => k.value === keepFor)!.days;
  return new Date(now.getTime() + days * DAY);
}

/** The option closest to the time left, so the settings control shows a sensible selection. */
export function closestKeepFor(expiresAt: Date | string, now: Date = new Date()): KeepFor {
  const daysLeft = (new Date(expiresAt).getTime() - now.getTime()) / DAY;
  return KEEP_FOR.reduce((best, k) =>
    Math.abs(k.days - daysLeft) < Math.abs(best.days - daysLeft) ? k : best,
  ).value;
}

/** Human countdown for a folder's expiry: "7 days left", "1 day left", "less than a day left". */
export function timeLeft(expiresAt: Date | string, now: Date = new Date()): string {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (ms <= 0) return "expired";
  if (ms < DAY) return "less than a day left";
  const days = Math.round(ms / DAY);
  return days === 1 ? "1 day left" : `${days} days left`;
}

/** True when the countdown should be shown in the warning colour. */
export function expiresSoon(expiresAt: Date | string, now: Date = new Date()): boolean {
  return new Date(expiresAt).getTime() - now.getTime() < 2 * DAY;
}
