import { SITE_HOST } from "@/lib/site";
import { cn } from "./cn";

export type MonoUrlProps = {
  username: string;
  folder?: string;
  /** Which part gets the orange highlight. */
  highlight?: "username" | "folder";
  /** Defaults to the deployed site's host. */
  host?: string;
  className?: string;
};

/** Renders <host>/<username>/<folder> exactly the way people will type it. */
export function MonoUrl({
  username,
  folder,
  highlight,
  host = SITE_HOST,
  className,
}: MonoUrlProps) {
  const mark = "bg-accent px-[3px] text-on-accent";
  return (
    <span className={cn("font-mono font-medium break-all", className)}>
      {host}/<span className={cn(highlight === "username" && mark)}>{username}</span>
      {folder ? (
        <>
          /<span className={cn(highlight === "folder" && mark)}>{folder}</span>
        </>
      ) : null}
    </span>
  );
}
