import { Suspense } from "react";
import { AppHeader, LogoMark, MonoUrl, buttonStyles } from "@/components/ui";
import { LinkDemo } from "./link-demo";
import { SignInForm } from "./sign-in-form";
import { TypedHeadline } from "./typed-headline";

const HEADLINE = ["Upload once.", "Present anywhere."];

const PROBLEMS = [
  ["The USB stick", "Left at home, or the PC won't read it."],
  [
    "Your email, on a public PC",
    "2FA on your phone while the room waits. Then you forget to log out.",
  ],
  ["The share link", "Forty characters nobody can type, and a sign-in wall behind it."],
  ["final_v3_REAL.pptx", "Scrolling through someone else's Downloads for the right file."],
] as const;

const STEPS = [
  ["Upload", "PDF, PowerPoint, Word, Excel, images and video, from your phone or laptop."],
  ["Name it", "The name is the link. Short enough to type from memory."],
  ["Present", "Open it on any computer and press Present. Full screen, arrow keys, animations."],
] as const;

const FEATURES = [
  [
    "Nothing to sign in to",
    "Only you sign in, on your own phone. The computer you present from never sees a password.",
  ],
  [
    "Presents in the browser",
    "PDFs page by page. PowerPoint with its animations and transitions. Video just plays.",
  ],
  ["Lock it with a PIN", "For anything you'd rather keep between you and the room."],
  ["Gone when you're done", "Links expire after 7 days, 30 days or a semester. You choose."],
  ["In your order", "Drag files into the order you'll present. Number keys jump straight to each."],
  ["Made for the front of the room", "One click to full screen. The keyboard does the rest."],
] as const;

const section = "mx-auto w-full max-w-6xl px-6 lg:px-12";
const eyebrow = "font-mono text-xs tracking-[0.12em] text-accent-text";

export default function HomePage() {
  return (
    <>
      <AppHeader />
      <main className="flex-1">
        {/* Hero */}
        <section
          className={`${section} grid items-center gap-14 py-14 lg:min-h-[calc(100dvh-3.5rem)] lg:grid-cols-[1.3fr_1fr] lg:gap-14 lg:py-16`}
        >
          <div className="flex flex-col">
            <p className={eyebrow}>FOR ANYONE WHO PRESENTS ON SOMEONE ELSE&apos;S COMPUTER</p>
            <TypedHeadline
              lines={HEADLINE}
              className="mt-5 text-[clamp(44px,12.5vw,64px)] lg:text-[clamp(48px,4.4vw,64px)] leading-[0.95] font-extrabold tracking-[-0.035em]"
            />
            <p className="mt-7 max-w-lg text-lg leading-[1.45] text-muted">
              Put your slides at a short link you can type from memory. On the lab PC, the projector
              laptop or a friend&apos;s Mac: open it, press Present, done.
            </p>
            <div id="start" className="mt-9 max-w-md scroll-mt-24">
              {/* Reads ?next= and ?error=, which are request-time data. */}
              <Suspense>
                <SignInForm />
              </Suspense>
            </div>
          </div>
          <LinkDemo />
        </section>

        {/* The problem */}
        <section className="border-t-[1.5px] border-ink">
          <div className={`${section} py-20 lg:py-28`}>
            <p className={eyebrow}>THE PROBLEM</p>
            <h2 className="mt-4 max-w-3xl text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-5xl">
              Presenting from someone else&apos;s computer is a mess.
            </h2>
            <ul className="mt-12 grid border-t-[1.5px] border-ink sm:grid-cols-2 lg:grid-cols-4">
              {PROBLEMS.map(([title, body]) => (
                <li
                  key={title}
                  className="border-b-[1.5px] border-ink py-6 sm:pr-6 lg:border-r-[1.5px] lg:border-b-0 lg:px-6 lg:first:pl-0 lg:last:border-r-0"
                >
                  <p className="font-mono text-sm font-bold">{title}</p>
                  <p className="mt-2 text-muted">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* The fix */}
        <section className="border-t-[1.5px] border-ink bg-card">
          <div className={`${section} py-20 lg:py-28`}>
            <p className={eyebrow}>THE FIX</p>
            <h2 className="mt-4 max-w-3xl text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-5xl">
              One link. Typed in five seconds.
            </h2>
            <p className="mt-6 text-lg text-muted">
              Upload tonight. Tomorrow, on any computer, type{" "}
              <MonoUrl
                username="maya"
                folder="thesis-defense"
                highlight="folder"
                className="text-ink"
              />
            </p>
            <ol className="mt-14 grid gap-10 sm:grid-cols-3 sm:gap-8">
              {STEPS.map(([title, body], i) => (
                <li key={title} className="border-t-[1.5px] border-ink pt-5">
                  <span className="font-mono text-5xl font-bold text-accent">0{i + 1}</span>
                  <p className="mt-4 text-2xl font-extrabold tracking-[-0.02em]">{title}</p>
                  <p className="mt-2 text-muted">{body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* What you get */}
        <section className="border-t-[1.5px] border-ink">
          <div className={`${section} py-20 lg:py-28`}>
            <p className={eyebrow}>WHAT YOU GET</p>
            <h2 className="mt-4 max-w-3xl text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-5xl">
              Built for the five minutes before you present.
            </h2>
            <ul className="mt-12 grid border-t-[1.5px] border-l-[1.5px] border-ink sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map(([title, body]) => (
                <li key={title} className="border-r-[1.5px] border-b-[1.5px] border-ink p-6 lg:p-8">
                  <p className="text-lg font-bold">{title}</p>
                  <p className="mt-2 text-muted">{body}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Closing call to action */}
        <section className="bg-ink text-paper">
          <div
            className={`${section} flex flex-col items-start gap-8 py-20 lg:flex-row lg:items-end lg:justify-between lg:py-24`}
          >
            <div>
              <h2 className="max-w-2xl text-4xl leading-[1.02] font-extrabold tracking-[-0.03em] sm:text-6xl">
                Your next presentation is one link away.
              </h2>
              <p className="mt-5 text-lg text-paper/70">
                Sign in with Google, name a folder, add your slides. About a minute.
              </p>
            </div>
            <a
              href="#start"
              className={buttonStyles({
                variant: "accent",
                size: "lg",
                className: "shrink-0 gap-3",
              })}
            >
              Get your link <span aria-hidden="true">→</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="border-t-[1.5px] border-ink">
        <div className={`${section} flex flex-wrap items-center justify-between gap-4 py-8`}>
          <span className="flex items-center gap-2 font-mono text-sm font-bold">
            <LogoMark className="size-4" />
            ezdeck
          </span>
          <span className="font-mono text-xs text-muted">
            Your files at a link you can remember. Nothing saved on the computer you present from.
          </span>
        </div>
      </footer>
    </>
  );
}
