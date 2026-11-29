"use client";

import { useSearchParams } from "next/navigation";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui";
import { signInWithGoogle } from "./auth/actions";
import { TestLogin } from "./test-login";

const ERRORS: Record<string, string> = {
  oauth: "Google sign-in didn't finish. Try again.",
  credentials: "That email and password don't match a test account.",
  disabled: "Test sign-in is turned off here.",
};

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" size="lg" className="w-full justify-between" disabled={pending}>
      <span>{pending ? "Opening Google…" : "Continue with Google"}</span>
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
  );
}

export function SignInForm() {
  const params = useSearchParams();
  const next = params.get("next") ?? "";
  const error = ERRORS[params.get("error") ?? ""];

  return (
    <div className="flex flex-col">
      {error ? (
        <p
          role="alert"
          className="mb-3 border-[1.5px] border-accent-text px-3 py-2 text-sm text-accent-text"
        >
          {error}
        </p>
      ) : null}
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>
      <p className="mt-3 text-center text-[13px] text-muted">
        Only for uploading. Opening a link never asks you to sign in.
      </p>
      {process.env.NEXT_PUBLIC_SHOW_TEST_LOGIN === "true" ? <TestLogin next={next} /> : null}
    </div>
  );
}
