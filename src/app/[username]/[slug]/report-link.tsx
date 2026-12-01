"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui";
import { REPORT_REASONS } from "@/lib/reports";
import { reportFolder } from "./actions";

/** S-01: a quiet "Report this link" that opens a short form. */
export function ReportLink({ username, slug }: { username: string; slug: string }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [details, setDetails] = useState("");
  const [state, setState] = useState<"idle" | "sent">("idle");
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();

  if (state === "sent") {
    return (
      <p role="status" className="text-sm text-muted">
        Thanks. We&apos;ll take a look.
      </p>
    );
  }

  if (!open) {
    return (
      <Button
        variant="ghost"
        className="h-auto px-0 text-sm text-muted"
        onClick={() => setOpen(true)}
      >
        Report this link
      </Button>
    );
  }

  return (
    <form
      className="w-full max-w-xl border-[1.5px] border-ink bg-card p-5"
      onSubmit={(e) => {
        e.preventDefault();
        if (!reason) return setError("Pick a reason.");
        start(async () => {
          const result = await reportFolder(username, slug, reason, details);
          if (result.ok) setState("sent");
          else setError(result.error);
        });
      }}
    >
      <fieldset>
        <legend className="font-bold">What&apos;s wrong with this link?</legend>
        <div className="mt-3 flex flex-col gap-2">
          {REPORT_REASONS.map((r) => (
            <label key={r.value} className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input
                type="radio"
                name="reason"
                value={r.value}
                checked={reason === r.value}
                onChange={() => {
                  setReason(r.value);
                  setError(undefined);
                }}
                className="size-4 accent-ink"
              />
              {r.label}
            </label>
          ))}
        </div>
      </fieldset>
      <label className="mt-4 block text-sm">
        Anything else? <span className="text-muted">(optional)</span>
        <textarea
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          maxLength={500}
          rows={3}
          className="mt-1.5 block w-full border-[1.5px] border-ink bg-paper p-2 text-sm outline-none focus:border-accent"
        />
      </label>
      {error ? (
        <p role="alert" className="mt-2 text-sm text-accent-text">
          {error}
        </p>
      ) : null}
      <div className="mt-4 flex gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Sending…" : "Send report"}
        </Button>
        <Button variant="secondary" onClick={() => setOpen(false)}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
