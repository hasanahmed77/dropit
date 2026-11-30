import Link from "next/link";
import { buttonStyles } from "@/components/ui";
import { SITE_HOST } from "@/lib/site";

/** Shown instead of a folder's files when it has expired or is PIN-locked. */
export function Unavailable({
  username,
  slug,
  reason,
}: {
  username: string;
  slug: string;
  reason: "expired" | "locked";
}) {
  return (
    <>
      <p className="font-mono text-lg text-muted">
        {SITE_HOST}/{username}/
      </p>
      <h1 className="mt-1 font-mono text-[clamp(48px,9vw,112px)] leading-none font-bold tracking-[-0.04em] break-all">
        {slug}
      </h1>
      <div className="mt-12 max-w-xl border-[1.5px] border-ink p-6">
        <h2 className="text-2xl font-bold">
          {reason === "expired" ? "This link has expired." : "This folder is locked."}
        </h2>
        <p className="mt-2 text-muted">
          {reason === "expired"
            ? "Its files were set to disappear after a while. Ask the owner to share them again."
            : "It needs a PIN. PIN entry is coming soon. Until then, ask the owner to remove the PIN."}
        </p>
        <Link href="/" className={buttonStyles({ variant: "secondary", className: "mt-6" })}>
          What is ezdeck?
        </Link>
      </div>
    </>
  );
}
