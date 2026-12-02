"use server";

import { cookies, headers } from "next/headers";
import { log } from "@/lib/log";
import { isReportReason } from "@/lib/reports";
import { reportPublicFolder, unlockPublicFolder } from "@/lib/viewer";

export type UnlockState = { ok: true } | { ok: false; error: string };

/** P-03: try a PIN for a shared folder; on success, set its access cookie. */
export async function unlockFolder(
  username: string,
  slug: string,
  pin: string,
): Promise<UnlockState> {
  const result = await unlockPublicFolder(username, slug, pin, await visitorIp());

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
      // A rate limit firing is the one PIN event worth seeing: it's what an attack looks like.
      log.warn("pin_rate_limited", { username, slug });
      return { ok: false, error: "Too many tries. Wait a minute, then try again." };
    case "invalid":
      return { ok: false, error: "A PIN is 4 digits." };
    default:
      return { ok: false, error: "This folder isn't available anymore." };
  }
}

/** Vercel sets x-forwarded-for; the first address is the visitor's. */
async function visitorIp(): Promise<string> {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown";
}

export type ReportState = { ok: true } | { ok: false; error: string };

/** S-01: report a shared folder to ezdeck's admins. */
export async function reportFolder(
  username: string,
  slug: string,
  reason: string,
  details: string,
): Promise<ReportState> {
  if (!isReportReason(reason)) {
    return { ok: false, error: "Pick a reason." };
  }
  const result = await reportPublicFolder(username, slug, reason, details, await visitorIp());
  if (result === "limited") {
    log.warn("report_rate_limited", { username, slug });
    return { ok: false, error: "You've sent a lot of reports. Try again in an hour." };
  }
  if (result === "missing") return { ok: false, error: "This link doesn't exist anymore." };
  log.info("report_submitted", { username, slug, reason });
  return { ok: true };
}
