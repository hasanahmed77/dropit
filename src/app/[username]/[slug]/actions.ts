"use server";

import { cookies, headers } from "next/headers";
import { unlockPublicFolder } from "@/lib/viewer";

export type UnlockState = { ok: true } | { ok: false; error: string };

/** P-03: try a PIN for a shared folder; on success, set its access cookie. */
export async function unlockFolder(
  username: string,
  slug: string,
  pin: string,
): Promise<UnlockState> {
  const h = await headers();
  // Vercel sets x-forwarded-for; the first address is the visitor's.
  const ip = h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
  const result = await unlockPublicFolder(username, slug, pin, ip);

  switch (result.status) {
    case "ok":
      (await cookies()).set(result.cookie.name, result.cookie.value, {
        path: result.cookie.path,
        maxAge: result.cookie.maxAge,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
      return { ok: true };
    case "wrong":
      return { ok: false, error: "Wrong PIN. Try again." };
    case "limited":
      return { ok: false, error: "Too many tries. Wait a minute, then try again." };
    case "invalid":
      return { ok: false, error: "A PIN is 4 digits." };
    default:
      return { ok: false, error: "This folder isn't available anymore." };
  }
}
