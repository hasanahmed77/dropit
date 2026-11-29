import Link from "next/link";
import { AppHeader, buttonStyles } from "@/components/ui";

export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-16 lg:px-12 lg:py-24">
        <p className="font-mono text-sm text-accent-text">404</p>
        <h1 className="mt-3 text-[40px] leading-none font-extrabold tracking-[-0.03em] lg:text-6xl">
          Nothing at this link.
        </h1>
        <p className="mt-4 max-w-xl text-[15px] leading-[1.45] text-muted lg:text-lg">
          Check the spelling. Links look like{" "}
          <span className="font-mono text-ink">username/folder</span>, all lowercase.
        </p>
        <Link href="/" className={buttonStyles({ variant: "secondary", className: "mt-8" })}>
          Go to ezdeck
        </Link>
      </main>
    </>
  );
}
