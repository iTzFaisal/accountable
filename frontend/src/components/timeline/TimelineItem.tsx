import type { ReactNode } from "react";
import { FileText, Mail, MoveRight, Phone } from "lucide-react";
import type { TimelineItem } from "../../api/types";
import { formatRelative } from "../../lib/dates";
import { addedByLabel } from "../../lib/people";
import { cn } from "../../lib/cn";

const TYPE_STYLE = {
  note: {
    icon: FileText,
    className: "bg-info/12 text-info-text",
    verb: "Note",
  },
  call: {
    icon: Phone,
    className: "bg-primary/16 text-primary-text",
    verb: "Call",
  },
  email: {
    icon: Mail,
    className: "bg-secondary/28 text-secondary-text",
    verb: "Email",
  },
  stage_change: {
    icon: MoveRight,
    className: "bg-tertiary/20 text-tertiary-text",
    verb: "Stage change",
  },
} as const;

export function TimelineIcon({
  kind,
  type,
}: {
  kind: "activity" | "stage_change";
  type?: "note" | "call" | "email";
}) {
  const style = kind === "stage_change" ? TYPE_STYLE.stage_change : TYPE_STYLE[type ?? "note"];
  const Icon = style.icon;
  return (
    <span
      className={cn(
        "relative z-10 grid h-7 w-7 shrink-0 place-items-center rounded-full ring-4 ring-surface",
        style.className,
      )}
    >
      <Icon aria-hidden="true" className="h-3.5 w-3.5" strokeWidth={1.75} />
    </span>
  );
}

export function TimelineItemRow({
  item,
  now,
  actions,
}: {
  item: TimelineItem;
  now: string;
  actions?: ReactNode;
}) {
  const timestamp = item.kind === "activity" ? item.occurred_at : item.changed_at;
  return (
    <li className="relative flex gap-3 pb-5 last:pb-0">
      <span
        aria-hidden="true"
        className="absolute left-[13px] top-7 h-[calc(100%-14px)] w-0.5 bg-line"
      />
      <TimelineIcon kind={item.kind} type={item.kind === "activity" ? item.type : undefined} />
      <div className="min-w-0 flex-1 pt-0.5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            {item.kind === "stage_change" ? (
              <p className="text-[14px] leading-6 text-ink">{item.title}</p>
            ) : (
              <p className="whitespace-pre-line text-[14px] leading-6 text-ink">
                {item.description}
              </p>
            )}
            <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[12px] text-ink-muted">
              {item.kind === "activity" ? (
                <span className="capitalize">{item.type}</span>
              ) : (
                <span>Stage change</span>
              )}
              <span aria-hidden="true">·</span>
              <span>{formatRelative(timestamp, now)}</span>
              {item.kind === "activity" && item.follow_up_date ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Follow-up {item.follow_up_done ? "done" : item.follow_up_date}</span>
                </>
              ) : null}
              {item.kind === "activity" ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-ink-muted">Added by {addedByLabel(item.added_by)}</span>
                </>
              ) : null}
            </p>
          </div>
          {actions}
        </div>
      </div>
    </li>
  );
}

export const timelineStyles = TYPE_STYLE;
