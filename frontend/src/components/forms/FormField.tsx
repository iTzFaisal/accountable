import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export function FormField({
  label,
  htmlFor,
  error,
  hint,
  children,
  className,
  required = false,
}: {
  label: string;
  htmlFor: string;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
  required?: boolean;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label htmlFor={htmlFor} className="block text-[13px] font-semibold text-ink">
        {label}
        {required ? (
          <span aria-hidden="true" className="ml-1 text-alert-text">
            *
          </span>
        ) : null}
      </label>
      {children}
      {hint && !error ? (
        <p className="text-[12px] leading-5 text-ink-muted">{hint}</p>
      ) : null}
      <FormError message={error} />
    </div>
  );
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <p role="alert" className="text-[12px] font-medium leading-5 text-alert-text">
      {message}
    </p>
  );
}
