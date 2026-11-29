import { Suspense } from "react";
import { MonoUrl, Wordmark } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

export default function SignInPage() {
  return (
    <main className="mx-auto flex w-full max-w-[440px] flex-1 flex-col px-6 pt-7 pb-8">
      <Wordmark />
      <h1 className="mt-24 text-[46px] leading-[0.98] font-extrabold tracking-[-0.03em]">
        Your files.
        <br />A link you can actually remember.
      </h1>

      <div className="mt-10 border-[1.5px] border-ink">
        <p className="border-b-[1.5px] border-ink px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] text-muted">
          TYPE THIS ON ANY COMPUTER
        </p>
        <p className="px-3 py-4 text-[19px]">
          <MonoUrl username="you" folder="cse327" highlight="username" />
        </p>
      </div>

      <p className="mt-4 text-[15px] leading-[1.45] text-muted">
        No Gmail, no 2FA, no logging out of the teacher&apos;s PC. Upload from your phone, open it
        from anywhere.
      </p>

      <div className="flex-1" />

      {/* Reads ?next= and ?error=, which are request-time data. */}
      <Suspense>
        <SignInForm />
      </Suspense>
    </main>
  );
}
