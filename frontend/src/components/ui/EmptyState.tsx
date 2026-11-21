import type { ReactNode } from "react";
import { SearchX, Inbox } from "lucide-react";

export function EmptyState({
  title,
  description,
  action,
  kind = "empty",
}: {
  title: string;
  description?: string;
  action?: ReactNode;
  kind?: "empty" | "no-match";
}) {
  const Icon = kind === "no-match" ? SearchX : Inbox;
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      <span className="mb-4 grid h-12 w-12 place-items-center rounded-full bg-surface-muted text-ink-muted">
        <Icon aria-hidden="true" className="h-5 w-5" />
      </span>
      <p className="serif text-[21px] leading-tight text-ink">{title}</p>
      {description ? (
        <p className="mt-2 max-w-[42ch] text-[13px] leading-6 text-ink-muted">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
