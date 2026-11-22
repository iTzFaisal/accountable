import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "../../lib/cn";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  invalid?: boolean;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ className, invalid, ...props }, ref) => (
    <input
      ref={ref}
      aria-invalid={invalid || undefined}
      className={cn(
        "h-10 w-full rounded-[12px] border bg-surface px-3 text-[14px] text-ink placeholder:text-ink-muted/60 transition-colors",
        "focus:border-focus focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        invalid ? "border-alert-text" : "border-control-line",
        "disabled:cursor-not-allowed disabled:bg-surface-muted/60 disabled:text-ink-muted",
        className,
      )}
      {...props}
    />
  ),
);
Input.displayName = "Input";
