import { Suspense } from "react";
import { AppHeader, MonoUrl } from "@/components/ui";
import { SignInForm } from "./sign-in-form";

const STEPS = [
  ["Upload", "from your phone, the night before."],
  ["Name it", "with your course code, like cse327."],
  ["Type the link", "on any computer. No login there."],
] as const;

export default function SignInPage() {
  return (
    <>
      <AppHeader />
      {/* Desktop: one screen, no scrolling. Type and spacing scale with the window height (vh). */}
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-12 px-6 py-10 lg:h-[calc(100dvh-3.5rem)] lg:min-h-[600px] lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:content-center lg:items-center lg:gap-20 lg:px-12 lg:py-[4vh]">
        <section className="flex flex-col">
          <h1 className="text-[46px] leading-[0.98] font-extrabold tracking-[-0.03em] sm:text-6xl lg:text-[clamp(44px,8vh,80px)]">
            Your files.
            <br />A link you can actually remember.
          </h1>

          <div className="mt-10 border-[1.5px] border-ink lg:mt-[4.5vh]">
            <p className="border-b-[1.5px] border-ink px-3 py-1.5 font-mono text-[11px] tracking-[0.08em] text-muted">
              TYPE THIS ON ANY COMPUTER
            </p>
            <p className="px-3 py-4 text-[19px] lg:px-4 lg:py-[2vh] lg:text-[clamp(19px,3vh,26px)]">
              <MonoUrl username="you" folder="cse327" highlight="username" />
            </p>
          </div>

          <p className="mt-4 max-w-xl text-[15px] leading-[1.45] text-muted lg:text-lg">
            No Gmail, no 2FA, no logging out of the teacher&apos;s PC. Upload from your phone, open
            it from anywhere.
          </p>

          <ol className="mt-10 hidden border-t-[1.5px] border-ink sm:grid sm:grid-cols-3 lg:mt-[4.5vh]">
            {STEPS.map(([title, body], i) => (
              <li
                key={title}
                className="flex flex-col gap-1 border-ink py-4 pr-4 sm:border-r-[1.5px] sm:px-4 sm:first:pl-0 sm:last:border-r-0 lg:py-[2vh]"
              >
                <span className="font-mono text-sm font-bold text-accent-text">{i + 1}</span>
                <span className="font-bold">{title}</span>
                <span className="text-sm text-muted">{body}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="sign-in-heading"
          className="flex flex-col lg:border-[1.5px] lg:border-ink lg:bg-card lg:p-[clamp(24px,4.5vh,40px)]"
        >
          <h2
            id="sign-in-heading"
            className="mb-2 hidden text-3xl font-extrabold tracking-[-0.02em] lg:block"
          >
            Sign in to upload
          </h2>
          <p className="mb-[3.5vh] hidden text-muted lg:block">
            One tap with Google, on your own device. You never sign in on the teacher&apos;s PC.
          </p>
          {/* Reads ?next= and ?error=, which are request-time data. */}
          <Suspense>
            <SignInForm />
          </Suspense>
        </section>
      </main>
    </>
  );
}
