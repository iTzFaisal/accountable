import type { ReactNode } from "react";
import { AlertTriangle } from "lucide-react";
import { cn } from "../../lib/cn";

export function Badge({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-1 text-[12px] font-semibold leading-none",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function LatePill({ label }: { label: string }) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-alert/15 px-2.5 py-1 text-[12px] font-semibold leading-none text-alert-text">
      <AlertTriangle aria-hidden="true" className="h-3 w-3" />
      {label}
    </span>
  );
}
