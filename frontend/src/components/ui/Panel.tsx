import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export function Panel({
  title,
  subtitle,
  count,
  countPill = false,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: string;
  subtitle?: string;
  count?: number | string;
  countPill?: boolean;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("panel", className)}>
      {title || action ? (
        <div className="flex items-start justify-between gap-4 px-6 pb-4 pt-6">
          <div>
            <h2 className="panel-title flex items-baseline gap-2">
              {title}
              {count !== undefined ? (
                <span
                  className={cn(
                    "mono font-medium text-ink-muted",
                    countPill
                      ? "rounded-full bg-surface-muted px-2 py-0.5 text-[10.5px] leading-4"
                      : "text-[13px]",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </h2>
            {subtitle ? (
              <p className="mt-0.5 text-[12px] text-ink-muted">{subtitle}</p>
            ) : null}
          </div>
          {action}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      className={cn("animate-pulse rounded-md bg-surface-muted", className)}
      aria-hidden="true"
    />
  );
}

export function SkeletonRows({ rows = 6 }: { rows?: number }) {
  return (
    <div className="space-y-3 px-6 py-5" aria-label="Loading">
      {Array.from({ length: rows }).map((_, index) => (
        <div key={index} className="flex items-center gap-4">
          <Skeleton className="h-4 w-1/4" />
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="h-4 w-1/6" />
          <Skeleton className="h-4 flex-1" />
        </div>
      ))}
    </div>
  );
}
