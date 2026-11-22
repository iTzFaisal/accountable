import type { ReactNode } from "react";
import { ThemeToggle } from "./ThemeToggle";

export function PageHeader({
  title,
  tagline,
  breadcrumb,
  actions,
  titleAdornment,
}: {
  title: string;
  tagline?: string;
  breadcrumb?: ReactNode;
  actions?: ReactNode;
  titleAdornment?: ReactNode;
}) {
  return (
    <header className="mb-6">
      {breadcrumb ? <div className="mb-2 text-[13px] text-ink-muted">{breadcrumb}</div> : null}
      <div className="flex items-end justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="page-title text-ink">{title}</h1>
            {titleAdornment}
          </div>
          {tagline ? (
            <p className="serif mt-1.5 text-[20px] leading-[1.3] text-ink-muted">{tagline}</p>
          ) : null}
        </div>
        <div className="flex items-center gap-3 pb-1">
          {actions}
          <ThemeToggle />
        </div>
      </div>
    </header>
  );
}
