import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { EllipsisVertical, Pencil, Trash2 } from "lucide-react";
import type { ActivityTimelineItem, TimelineItem } from "../../api/types";
import { differenceInCalendarDays, format, parseISO } from "date-fns";
import { TimelineItemRow } from "./TimelineItem";
import { EmptyState } from "../ui/EmptyState";

function dayLabel(timestamp: string, now: string): string {
  const date = parseISO(timestamp);
  const reference = parseISO(now);
  const sameDay = format(date, "yyyy-MM-dd") === format(reference, "yyyy-MM-dd");
  if (sameDay) return "Today";
  if (differenceInCalendarDays(reference, date) === 1) return "Yesterday";
  return format(date, "d MMMM yyyy");
}

function groupItems(items: TimelineItem[], now: string) {
  const groups: { label: string; items: TimelineItem[] }[] = [];
  for (const item of items) {
    const timestamp = item.kind === "activity" ? item.occurred_at : item.changed_at;
    const label = dayLabel(timestamp, now);
    const last = groups[groups.length - 1];
    if (last && last.label === label) {
      last.items.push(item);
    } else {
      groups.push({ label, items: [item] });
    }
  }
  return groups;
}

export function ActivityMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label="Activity actions"
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-ink-muted transition-colors hover:bg-ink/[0.06] hover:text-ink"
        >
          <EllipsisVertical aria-hidden="true" className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[140px] rounded-[12px] border border-line bg-surface p-1 shadow-panel"
        >
          <DropdownMenu.Item
            onSelect={onEdit}
            className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-ink outline-none data-[highlighted]:bg-surface-muted"
          >
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={onDelete}
            className="flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-alert-text outline-none data-[highlighted]:bg-alert/10"
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            Delete
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}

export function Timeline({
  items,
  now,
  onEdit,
  onDelete,
}: {
  items: TimelineItem[];
  now: string;
  onEdit?: (item: ActivityTimelineItem) => void;
  onDelete?: (item: ActivityTimelineItem) => void;
}) {
  if (items.length === 0) {
    return (
      <EmptyState
        title="Nothing has happened yet."
        description="Log a note, call or email to start this record's history."
      />
    );
  }

  return (
    <div className="space-y-5">
      {groupItems(items, now).map((group) => (
        <section key={group.label} aria-label={group.label}>
          <h3 className="table-heading mb-3 text-ink-muted">{group.label}</h3>
          <ol className="space-y-0">
            {group.items.map((item) => (
              <TimelineItemRow
                key={`${item.kind}-${item.id}`}
                item={item}
                now={now}
                actions={
                  item.kind === "activity" && (onEdit || onDelete) ? (
                    <ActivityMenu
                      onEdit={() => onEdit?.(item)}
                      onDelete={() => onDelete?.(item)}
                    />
                  ) : undefined
                }
              />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
