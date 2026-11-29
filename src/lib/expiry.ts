const DAY = 24 * 60 * 60 * 1000;

/** Human countdown for a folder's expiry: "6 days left", "expires tomorrow", "expired". */
export function timeLeft(expiresAt: Date | string, now: Date = new Date()): string {
  const ms = new Date(expiresAt).getTime() - now.getTime();
  if (ms <= 0) return "expired";
  const days = Math.floor(ms / DAY);
  if (days === 0) return "expires today";
  if (days === 1) return "expires tomorrow";
  return `${days} days left`;
}

/** True when the countdown should be shown in the warning colour. */
export function expiresSoon(expiresAt: Date | string, now: Date = new Date()): boolean {
  return new Date(expiresAt).getTime() - now.getTime() < 2 * DAY;
}
