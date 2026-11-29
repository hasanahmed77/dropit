import { Button } from "@/components/ui";
import { signInWithTestAccount } from "./auth/actions";

/**
 * Local dev and E2E only. The server action re-checks ENABLE_TEST_LOGIN and refuses in
 * production, so showing this form by mistake can't open a password login there.
 */
export function TestLogin({ next }: { next: string }) {
  return (
    <details className="mt-6 border-t border-line pt-3 text-sm">
      <summary className="cursor-pointer font-mono text-xs text-muted">DEV: TEST ACCOUNT</summary>
      <form action={signInWithTestAccount} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="next" value={next} />
        <label className="flex flex-col gap-1">
          Email
          <input
            name="email"
            type="email"
            required
            className="h-11 border-[1.5px] border-ink bg-card px-3 font-mono"
          />
        </label>
        <label className="flex flex-col gap-1">
          Password
          <input
            name="password"
            type="password"
            required
            className="h-11 border-[1.5px] border-ink bg-card px-3 font-mono"
          />
        </label>
        <Button type="submit" variant="secondary">
          Sign in with test account
        </Button>
      </form>
    </details>
  );
}
