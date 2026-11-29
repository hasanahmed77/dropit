"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { Button, Input } from "@/components/ui";
import { checkUsername, claimUsername, type ClaimState, type UsernameCheck } from "./actions";

const RULES = [
  "a–z, 0–9 and hyphens",
  "3 to 20 characters",
  "Lowercase; CSE327 and cse327 are the same",
];

export function ClaimUsernameForm({
  host,
  next,
  suggestion,
}: {
  host: string;
  next: string;
  suggestion: string;
}) {
  const [state, formAction, submitting] = useActionState<ClaimState, FormData>(claimUsername, {});
  const [name, setName] = useState(state.value ?? suggestion);
  const [check, setCheck] = useState<UsernameCheck | null>(null);
  const [checking, startCheck] = useTransition();

  // Debounced availability check; ignore answers for a name the user has since changed.
  useEffect(() => {
    if (!name) return;
    const timer = setTimeout(() => {
      startCheck(async () => {
        const result = await checkUsername(name);
        setCheck((prev) => (result.name === name.trim().toLowerCase() ? result : prev));
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [name]);

  const current = check && check.name === name.trim().toLowerCase() ? check : null;
  const error = state.error && state.value === name ? state.error : undefined;
  const hint = !name
    ? "Pick something short. You'll type it in front of the class."
    : checking || !current
      ? "Checking…"
      : current.message;

  return (
    <form action={formAction} className="flex flex-1 flex-col">
      <input type="hidden" name="next" value={next} />
      <Input
        label="Username"
        name="username"
        prefix={`${host}/`}
        value={name}
        onChange={(e) => setName(e.target.value.toLowerCase())}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={20}
        required
        error={error ?? (current && !current.available ? current.message : undefined)}
        hint={current?.available ? <span className="font-medium text-ok">✓ {hint}</span> : hint}
      />

      <ul className="mt-6 flex flex-col gap-2 font-mono text-[13px] text-muted">
        {RULES.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>

      {/* On phones the button sits at the bottom, thumb-reachable; on desktop it follows the form. */}
      <div className="flex-1 lg:hidden" />

      <Button
        type="submit"
        size="lg"
        className="mt-10 w-full justify-between"
        disabled={submitting || !name || current?.available === false}
      >
        <span>
          {submitting ? "Claiming…" : "Claim "}
          {!submitting && (
            <span className="font-mono">
              {host}/{name || "…"}
            </span>
          )}
        </span>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Button>
    </form>
  );
}
