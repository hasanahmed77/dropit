"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin, resolveReports, setTakedown } from "@/lib/admin";
import { REPORT_REASONS } from "@/lib/reports";

/** Every admin action re-checks that the caller is an admin. */

export async function takeDown(folderId: string, reason: string) {
  await requireAdmin();
  const label = REPORT_REASONS.find((r) => r.value === reason)?.label ?? "Broke ezdeck's rules";
  await setTakedown(folderId, label);
  revalidatePath("/admin");
}

export async function restore(folderId: string) {
  await requireAdmin();
  await setTakedown(folderId, null);
  revalidatePath("/admin");
}

export async function dismiss(folderId: string) {
  await requireAdmin();
  await resolveReports(folderId, "dismissed");
  revalidatePath("/admin");
}
