import { forwardRef, type ButtonHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

type Variant = "primary" | "secondary" | "ghost" | "destructive";
type Size = "md" | "sm" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-primary text-on-brand hover:bg-primary-hover disabled:hover:bg-primary shadow-primary",
  secondary:
    "bg-surface text-ink border border-control-line hover:bg-row-hover disabled:hover:bg-surface",
  ghost:
    "bg-transparent text-ink-muted hover:bg-hover-tint hover:text-ink disabled:hover:bg-transparent",
  destructive:
    "bg-alert-button text-on-alert hover:bg-alert-button-hover disabled:hover:bg-alert-button",
};

const SIZES: Record<Size, string> = {
  md: "h-10 px-4 text-[13.5px] gap-2",
  sm: "h-9 px-3 text-[13px] gap-2",
  icon: "h-9 w-9 p-0",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", type = "button", ...props }, ref) => (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex items-center justify-center rounded-[12px] font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    />
  ),
);
Button.displayName = "Button";
