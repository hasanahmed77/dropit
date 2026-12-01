import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { OfficePlayground } from "./playground";

export const metadata: Metadata = { title: "Office viewer test", robots: { index: false } };

/**
 * Development only: present a PowerPoint deck in Microsoft's viewer from your own machine.
 *
 * Microsoft fetches the file itself, so it can't reach files on localhost. This page hands it a
 * public file instead (by default the sample deck in this repo, via GitHub; or ?src=<public URL>),
 * inside the real presenter, so START, the arrow keys and full screen can be tried before merging.
 * "system" is a reserved username, so this can't shadow anyone's folder.
 */
export default function OfficeTestPage() {
  if (process.env.NODE_ENV === "production") notFound();
  return (
    <Suspense fallback={<div className="flex-1 bg-black" />}>
      <OfficePlayground />
    </Suspense>
  );
}
