"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, resolveReports, setTakedown } from "@/lib/admin";
import { log } from "@/lib/log";
import { REPORT_REASONS } from "@/lib/reports";

/** Every admin action re-checks that the caller is an admin. */

export async function takeDown(folderId: string, reason: string) {
  const { userId } = await requireAdmin();
  log.info("admin_takedown", { folderId, reason, adminId: userId });
  const label = REPORT_REASONS.find((r) => r.value === reason)?.label ?? "Broke ezdeck's rules";
  await setTakedown(folderId, label);
  revalidatePath("/admin");
}

export async function restore(folderId: string) {
  const { userId } = await requireAdmin();
  log.info("admin_restore", { folderId, adminId: userId });
  await setTakedown(folderId, null);
  revalidatePath("/admin");
}

export async function dismiss(folderId: string) {
  const { userId } = await requireAdmin();
  log.info("admin_dismiss", { folderId, adminId: userId });
  await resolveReports(folderId, "dismissed");
  revalidatePath("/admin");
}
