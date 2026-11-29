import type { ComponentProps, ReactNode } from "react";
import { cn } from "./cn";

export type InputProps = ComponentProps<"input"> & {
  label: string;
  /** Fixed text before the value, e.g. "ezdeck.vercel.app/". Shown in mono. */
  prefix?: ReactNode;
  hint?: ReactNode;
  error?: string;
};

export function Input({ label, prefix, hint, error, id, className, ...props }: InputProps) {
  const inputId = id ?? props.name;
  const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={inputId} className="font-mono text-[11px] tracking-[0.08em] text-muted">
        {label.toUpperCase()}
      </label>
      <div
        className={cn(
          "flex h-[60px] items-center border-[1.5px] bg-card font-mono text-[19px]",
          error ? "border-accent-text" : "border-ink",
        )}
      >
        {prefix ? <span className="pl-3.5 text-muted">{prefix}</span> : null}
        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            "h-full min-w-0 flex-1 bg-transparent pr-3.5 font-medium outline-none",
            !prefix && "pl-3.5",
            className,
          )}
          {...props}
        />
      </div>
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-accent-text">
          {error}
        </p>
      ) : hint ? (
        <p id={`${inputId}-hint`} className="text-sm text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
