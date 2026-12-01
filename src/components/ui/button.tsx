import type { ComponentProps } from "react";
import { cn } from "./cn";

type Variant = "primary" | "secondary" | "accent" | "ghost" | "danger";
type Size = "md" | "lg" | "icon";

const variants: Record<Variant, string> = {
  primary: "bg-ink text-paper hover:bg-ink/90",
  secondary: "border-[1.5px] border-ink bg-transparent text-ink hover:bg-ink/5",
  accent: "border-[1.5px] border-on-accent bg-accent text-on-accent hover:bg-accent/90",
  ghost: "bg-transparent text-ink underline underline-offset-4 hover:text-muted",
  danger: "bg-transparent text-accent-text hover:underline",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-4 text-[15px]",
  lg: "h-14 px-5 text-base",
  /** Square 44px, for icon-only buttons (give them an aria-label). */
  icon: "size-11 shrink-0",
};

/** Button classes, also for links that should look like buttons (`<Link className={...}>`). */
export function buttonStyles({
  variant = "primary",
  size = "md",
  className,
}: { variant?: Variant; size?: Size; className?: string } = {}) {
  return cn(
    "inline-flex cursor-pointer items-center justify-center gap-2.5 font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
    variants[variant],
    sizes[size],
    className,
  );
}

export type ButtonProps = ComponentProps<"button"> & { variant?: Variant; size?: Size };

export function Button({
  variant = "primary",
  size = "md",
  className,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      data-variant={variant}
      className={buttonStyles({ variant, size, className })}
      {...props}
    />
  );
}
