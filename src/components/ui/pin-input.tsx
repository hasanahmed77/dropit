"use client";

import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from "react";
import { cn } from "./cn";

type PinInputProps = {
  /** Called once all 4 digits are filled. Remount (change `key`) to clear the boxes. */
  onComplete: (pin: string) => void;
  label: string;
  disabled?: boolean;
  invalid?: boolean;
  autoFocus?: boolean;
  size?: "md" | "lg";
  /** Show dots instead of digits, e.g. on a projector where the whole room can see the screen. */
  masked?: boolean;
};

/** Four single-digit boxes. Typing moves forward, Backspace moves back, pasting fills them all. */
export function PinInput({
  onComplete,
  label,
  disabled,
  invalid,
  autoFocus,
  size = "md",
  masked = false,
}: PinInputProps) {
  const [digits, setDigits] = useState(["", "", "", ""]);
  const refs = useRef<Array<HTMLInputElement | null>>([]);

  // A wrong PIN remounts the boxes while they're still disabled (the check is running), and a
  // disabled box can't take focus. So focus the first box when they turn enabled again. Only on
  // that change, never on first load, so it can't steal focus from someone already typing.
  const wasDisabled = useRef(disabled);
  useEffect(() => {
    if (autoFocus && wasDisabled.current && !disabled) refs.current[0]?.focus();
    wasDisabled.current = disabled;
  }, [autoFocus, disabled]);

  function update(next: string[], focus?: number) {
    setDigits(next);
    if (focus !== undefined) refs.current[focus]?.focus();
    if (next.every((d) => d !== "")) onComplete(next.join(""));
  }

  function onChange(i: number, raw: string) {
    const d = raw.replace(/\D/g, "").slice(-1);
    const next = [...digits];
    next[i] = d;
    update(next, d && i < 3 ? i + 1 : undefined);
  }

  function onKeyDown(i: number, e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === "Backspace" && !digits[i] && i > 0) {
      e.preventDefault();
      const next = [...digits];
      next[i - 1] = "";
      update(next, i - 1);
    } else if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
    else if (e.key === "ArrowRight" && i < 3) refs.current[i + 1]?.focus();
  }

  function onPaste(e: ClipboardEvent<HTMLInputElement>) {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
    if (!pasted) return;
    e.preventDefault();
    const next = ["", "", "", ""].map((_, i) => pasted[i] ?? "");
    update(next, Math.min(pasted.length, 3));
  }

  return (
    <div role="group" aria-label={label} className="flex gap-2.5 lg:gap-3.5">
      {digits.map((d, i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          value={d}
          onChange={(e) => onChange(i, e.target.value)}
          onKeyDown={(e) => onKeyDown(i, e)}
          onPaste={onPaste}
          onFocus={(e) => e.target.select()}
          type={masked ? "password" : "text"}
          inputMode="numeric"
          // Masked PINs are typed in front of others: keep password managers from offering to save.
          autoComplete={masked ? "off" : i === 0 ? "one-time-code" : "off"}
          data-1p-ignore={masked || undefined}
          data-lpignore={masked ? "true" : undefined}
          pattern="[0-9]*"
          maxLength={1}
          disabled={disabled}
          autoFocus={autoFocus && i === 0}
          aria-label={`PIN digit ${i + 1}`}
          aria-invalid={invalid || undefined}
          className={cn(
            "border-[1.5px] bg-card text-center font-mono font-bold outline-none focus:border-[3px] focus:border-accent disabled:opacity-60",
            size === "lg"
              ? "h-[88px] w-[68px] text-[44px] sm:h-[116px] sm:w-24 sm:text-[56px]"
              : "h-14 w-12 text-2xl",
            invalid ? "border-accent-text" : "border-ink",
          )}
        />
      ))}
    </div>
  );
}
