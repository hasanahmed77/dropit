import { cn } from "./cn";

export type MonoUrlProps = {
  username: string;
  folder?: string;
  /** Which part gets the orange highlight. */
  highlight?: "username" | "folder";
  className?: string;
};

/** Renders dropit/<username>/<folder> the way people will type it. */
export function MonoUrl({ username, folder, highlight, className }: MonoUrlProps) {
  const mark = "bg-accent px-[3px]";
  return (
    <span className={cn("font-mono font-medium", className)}>
      dropit/<span className={cn(highlight === "username" && mark)}>{username}</span>
      {folder ? (
        <>
          /<span className={cn(highlight === "folder" && mark)}>{folder}</span>
        </>
      ) : null}
    </span>
  );
}
