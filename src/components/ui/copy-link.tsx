"use client";

import { useState } from "react";
import { Button, type ButtonProps } from "./button";

type CopyLinkProps = Omit<ButtonProps, "onClick" | "children"> & {
  url: string;
  /** Show "Copy link" text next to the icon. Icon-only buttons get an aria-label instead. */
  withLabel?: boolean;
  label?: string;
};

export function CopyLink({
  url,
  withLabel = false,
  label,
  variant = "secondary",
  ...props
}: CopyLinkProps) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard can be blocked (http, permissions). Fall back to a prompt the user can copy from.
      window.prompt("Copy this link:", url);
    }
  }

  const text = copied ? "Copied" : "Copy link";
  return (
    <Button
      variant={variant}
      onClick={copy}
      aria-label={withLabel ? undefined : `${label ?? "Copy link"}${copied ? " (copied)" : ""}`}
      size={withLabel ? "md" : "icon"}
      {...props}
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        aria-hidden="true"
        className="shrink-0"
      >
        {copied ? (
          <path d="M4 12l5 5L20 6" />
        ) : (
          <>
            <rect x="8" y="8" width="12" height="12" />
            <path d="M16 8V4H4v12h4" />
          </>
        )}
      </svg>
      {withLabel ? (
        <span aria-live="polite">{text}</span>
      ) : (
        <span className="sr-only" aria-live="polite">
          {copied ? "Copied" : ""}
        </span>
      )}
    </Button>
  );
}
