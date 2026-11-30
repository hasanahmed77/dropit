import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * PIN cryptography. Pure functions that take the secret explicitly, so they're easy to test;
 * server code gets the secret from `pinSecret()`.
 *
 * - The stored PIN is HMAC(pinKey, "<folderId>:<pin>"): bound to the folder, useless without the
 *   server secret, so a database leak alone can't be brute-forced.
 * - A visitor who enters the right PIN gets an access cookie for that folder only, signed with a
 *   separate key and tied to the current PIN: changing or removing the PIN logs everyone out.
 * - Visitor IPs are only ever stored as HMACs, for rate limiting.
 */

/** How long an unlocked folder stays unlocked in that browser. */
export const ACCESS_TTL_MS = 12 * 60 * 60 * 1000;

export function pinSecret(): string {
  const secret = process.env.PIN_SECRET;
  if (!secret || secret.length < 32) throw new Error("PIN_SECRET must be set (32+ characters)");
  return secret;
}

function key(secret: string, purpose: string): Buffer {
  return createHmac("sha256", secret).update(`ezdeck:${purpose}:v1`).digest();
}

function mac(k: Buffer, message: string): string {
  return createHmac("sha256", k).update(message).digest("base64url");
}

export function isValidPin(pin: string): boolean {
  return /^\d{4}$/.test(pin);
}

/** What's stored in folders.pin_hmac (43 base64url characters). */
export function hashPin(secret: string, folderId: string, pin: string): string {
  return mac(key(secret, "pin"), `${folderId}:${pin}`);
}

export function hashIp(secret: string, ip: string): string {
  return mac(key(secret, "ip"), ip);
}

export function accessCookieName(folderId: string): string {
  return `ezdeck_pin_${folderId}`;
}

export function signAccess(
  secret: string,
  folderId: string,
  pinHmac: string,
  expiresAt: number,
): string {
  return `${expiresAt}.${mac(key(secret, "access"), `${folderId}:${pinHmac}:${expiresAt}`)}`;
}

export function verifyAccess(
  secret: string,
  token: string | undefined,
  folderId: string,
  pinHmac: string,
  now = Date.now(),
): boolean {
  if (!token) return false;
  const [rawExp, signature] = token.split(".");
  const expiresAt = Number(rawExp);
  if (!signature || !Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;
  const expected = Buffer.from(signAccess(secret, folderId, pinHmac, expiresAt).split(".")[1]);
  const given = Buffer.from(signature);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
