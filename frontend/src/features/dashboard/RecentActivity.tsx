import { Link } from "react-router-dom";
import { FileText, Mail, MoveRight, Phone } from "lucide-react";
import type { DashboardRecent } from "../../api/types";
import { formatRelative } from "../../lib/dates";
import { addedByLabel } from "../../lib/people";
import { Panel } from "../../components/ui/Panel";
import { EmptyState } from "../../components/ui/EmptyState";
import { cn } from "../../lib/cn";

const ACTIVITY_ICON = {
  note: { icon: FileText, className: "bg-info/12 text-info-text" },
  call: { icon: Phone, className: "bg-primary/16 text-primary-text" },
  email: { icon: Mail, className: "bg-secondary/28 text-secondary-text" },
  stage_change: { icon: MoveRight, className: "bg-tertiary/20 text-tertiary-text" },
} as const;

const ACTIVITY_VERB = {
  note: "Note added to",
  call: "Call logged on",
  email: "Email logged on",
} as const;

export function RecentActivity({ items, now }: { items: DashboardRecent[]; now: string }) {
  return (
    <Panel
      title="Recent activity"
      subtitle="The latest events across every record"
      bodyClassName="px-6 pb-2"
    >
      {items.length === 0 ? (
        <EmptyState
          title="Nothing has happened yet."
          description="Log an activity or move a deal to start the history."
        />
      ) : (
        <ul aria-label="Recent activity">
          {items.map((item) => {
            const style =
              item.kind === "stage_change" ? ACTIVITY_ICON.stage_change : ACTIVITY_ICON[item.type];
            const Icon = style.icon;
            const path =
              item.subject.type === "contact"
                ? `/contacts/${item.subject.id}`
                : `/deals/${item.subject.id}`;
            const timestamp = item.kind === "activity" ? item.occurred_at : item.changed_at;
            return (
              <li
                key={`${item.kind}-${item.id}`}
                className="flex items-start gap-3 border-t border-line py-3 first:border-t-0"
              >
                <span
                  className={cn(
                    "mt-0.5 grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full",
                    style.className,
                  )}
                >
                  <Icon aria-hidden="true" className="h-[15px] w-[15px]" strokeWidth={1.75} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] leading-5 text-ink">
                    {item.kind === "activity" ? (
                      <>
                        {ACTIVITY_VERB[item.type]}{" "}
                        <Link to={path} className="font-semibold text-info-text hover:underline">
                          {item.subject.name}
                        </Link>
                      </>
                    ) : (
                      <>
                        <Link to={path} className="font-semibold text-info-text hover:underline">
                          {item.subject.name}
                        </Link>{" "}
                        {item.title.replace(/^Moved /, "moved ")}
                      </>
                    )}
                  </p>
                  {item.kind === "activity" && item.description ? (
                    <p className="mt-0.5 line-clamp-2 max-w-[78ch] text-[12px] leading-5 text-ink-muted">
                      {item.description}
                    </p>
                  ) : null}
                </div>
                <p className="flex shrink-0 items-center gap-1.5 text-[11px] text-ink-muted">
                  {item.kind === "activity" ? (
                    <>
                      <span className="text-ink-muted">Added by {addedByLabel(item.added_by)}</span>
                      <span aria-hidden="true">·</span>
                    </>
                  ) : null}
                  <span className="mono">{formatRelative(timestamp, now)}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
