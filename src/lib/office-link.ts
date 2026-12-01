import { createHmac, timingSafeEqual } from "node:crypto";

/**
 * Short-lived links for Microsoft's Office viewer (ADR 0004).
 *
 * Microsoft's viewer fetches the file from its own servers, so it has no visitor cookie, and it
 * refuses source URLs with a `token` query parameter (which Supabase signed URLs use). So the
 * present page hands it a link on our domain, signed with our own key, which redirects to a
 * Supabase signed URL. The signature covers the file, the expiry and the folder's current PIN, so
 * changing the PIN invalidates links already handed out.
 */

export const OFFICE_LINK_TTL_MS = 5 * 60 * 1000;

function key(secret: string): Buffer {
  return createHmac("sha256", secret).update("ezdeck:office-link:v1").digest();
}

function signature(secret: string, fileId: string, pinHmac: string | null, expiresAt: number) {
  return createHmac("sha256", key(secret))
    .update(`${fileId}:${pinHmac ?? ""}:${expiresAt}`)
    .digest("base64url");
}

export function signOfficeLink(
  secret: string,
  fileId: string,
  pinHmac: string | null,
  expiresAt: number,
): { exp: string; sig: string } {
  return { exp: String(expiresAt), sig: signature(secret, fileId, pinHmac, expiresAt) };
}

export function verifyOfficeLink(
  secret: string,
  fileId: string,
  pinHmac: string | null,
  exp: string | null,
  sig: string | null,
  now = Date.now(),
): boolean {
  const expiresAt = Number(exp);
  if (!sig || !Number.isSafeInteger(expiresAt) || expiresAt <= now) return false;
  if (expiresAt > now + OFFICE_LINK_TTL_MS) return false; // refuse links minted too far ahead
  const expected = Buffer.from(signature(secret, fileId, pinHmac, expiresAt));
  const given = Buffer.from(sig);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
