"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { PinInput } from "@/components/ui";
import { unlockFolder } from "./actions";

/** The PIN boxes on a locked folder. Opens on the 4th digit; no button to press. */
export function PinGate({ username, slug }: { username: string; slug: string }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  return (
    <div className="mt-12">
      <p className="flex items-center gap-2.5 text-[22px] font-medium">
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <rect x="5" y="11" width="14" height="9" />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        </svg>
        Enter the PIN
      </p>
      <div className="mt-5">
        <PinInput
          key={attempt}
          label="PIN"
          size="lg"
          masked
          autoFocus
          disabled={pending}
          invalid={Boolean(error)}
          onComplete={(pin) =>
            start(async () => {
              const result = await unlockFolder(username, slug, pin);
              if (result.ok) {
                setError(undefined);
                router.refresh();
              } else {
                setError(result.error);
                setAttempt((n) => n + 1);
              }
            })
          }
        />
      </div>
      <p
        role={error ? "alert" : undefined}
        className={`mt-4 font-mono text-sm ${error ? "text-accent-text" : "text-muted"}`}
      >
        {pending ? "Checking…" : (error ?? "Opens on the 4th digit. No button to press.")}
      </p>
    </div>
  );
}
