"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button, PinInput, Segmented } from "@/components/ui";
import { KEEP_FOR, type KeepFor } from "@/lib/expiry";
import { removePin, setKeepFor, setPin } from "./actions";

/** P-01 and P-02: how long the folder lives, and whether it needs a PIN. */
export function FolderSettings({
  folderId,
  keepFor: initialKeepFor,
  hasPin,
}: {
  folderId: string;
  keepFor: KeepFor;
  hasPin: boolean;
}) {
  const router = useRouter();
  const [keepFor, setKeepForState] = useState(initialKeepFor);
  const [editingPin, setEditingPin] = useState(false);
  const [pinAttempt, setPinAttempt] = useState(0);
  const [pending, start] = useTransition();
  const [message, setMessage] = useState<{ text: string; error?: boolean }>();

  function run(action: () => Promise<{ ok: boolean; error?: string }>, done: string) {
    setMessage(undefined);
    start(async () => {
      const result = await action();
      if (!result.ok) setMessage({ text: result.error ?? "Something went wrong.", error: true });
      else {
        setMessage({ text: done });
        setEditingPin(false);
        router.refresh();
      }
    });
  }

  return (
    <section aria-label="Folder settings" className="mt-10">
      <p className="font-mono text-[11px] tracking-[0.08em] text-muted">KEEP FOR</p>
      <div className="mt-2">
        <Segmented
          label="Keep for"
          options={KEEP_FOR}
          value={keepFor}
          onChange={(value) => {
            setKeepForState(value);
            run(() => setKeepFor(folderId, value), "Saved. The countdown starts from now.");
          }}
        />
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-y border-line py-3">
        <span className="flex items-center gap-2 text-[15px]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <rect x="5" y="11" width="14" height="9" />
            <path d="M8 11V8a4 4 0 0 1 8 0v3" />
          </svg>
          {hasPin
            ? "PIN is on. Visitors need it to see files."
            : "No PIN. Anyone with the link can open it."}
        </span>
        {!editingPin ? (
          <span className="flex gap-4">
            <Button
              variant="ghost"
              className="h-9 px-0 text-sm"
              onClick={() => setEditingPin(true)}
            >
              {hasPin ? "Change PIN" : "Set a PIN"}
            </Button>
            {hasPin ? (
              <Button
                variant="ghost"
                className="h-9 px-0 text-sm"
                disabled={pending}
                onClick={() => run(() => removePin(folderId), "PIN removed.")}
              >
                Remove PIN
              </Button>
            ) : null}
          </span>
        ) : null}
      </div>

      {editingPin ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          <PinInput
            key={pinAttempt}
            label="New PIN"
            autoFocus
            disabled={pending}
            onComplete={(pin) =>
              run(async () => {
                const result = await setPin(folderId, pin);
                if (!result.ok) setPinAttempt((n) => n + 1);
                return result;
              }, "PIN saved. Anyone who unlocked it before will need the new one.")
            }
          />
          <Button variant="ghost" className="h-9 px-0 text-sm" onClick={() => setEditingPin(false)}>
            Cancel
          </Button>
          <p className="w-full text-xs text-muted">Pick 4 digits you can say out loud in class.</p>
        </div>
      ) : null}

      {message ? (
        <p
          role={message.error ? "alert" : "status"}
          className={`mt-3 text-sm ${message.error ? "text-accent-text" : "text-ok"}`}
        >
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
