import type { ReactNode } from "react";

export type RowProps = {
  title: ReactNode;
  meta?: ReactNode;
  /** Right-side controls, e.g. a copy button. */
  actions?: ReactNode;
};

/** A list row separated by a hairline, as in "Your folders". Use inside a <ul>. */
export function Row({ title, meta, actions }: RowProps) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-3.5">
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate font-mono text-[17px] font-medium">{title}</span>
        {meta ? <span className="text-[13px] text-muted">{meta}</span> : null}
      </div>
      {actions}
    </li>
  );
}
