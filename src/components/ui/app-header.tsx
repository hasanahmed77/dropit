import type { ReactNode } from "react";
import { Wordmark } from "./wordmark";

/** Full-width top bar with an ink rule, as on the viewer designs. Right side is free for actions. */
export function AppHeader({ children }: { children?: ReactNode }) {
  return (
    <header className="border-b-[1.5px] border-ink">
      <div className="mx-auto flex h-14 w-full max-w-6xl items-center justify-between px-6 lg:px-12">
        <Wordmark />
        {children}
      </div>
    </header>
  );
}
