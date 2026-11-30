"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** On the folder page, keys 1–9 open that file in present mode. */
export function KeyboardNav({ base, count }: { base: string; count: number }) {
  const router = useRouter();
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest("input, textarea, [contenteditable]"))
        return;
      const n = Number(e.key);
      if (Number.isInteger(n) && n >= 1 && n <= Math.min(count, 9)) {
        e.preventDefault();
        router.push(`${base}/${n}`);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [base, count, router]);
  return null;
}
