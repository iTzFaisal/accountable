import { differenceInCalendarDays, parseISO } from "date-fns";

export type FollowUpBucket = "overdue" | "upcoming" | "later";

/** Overdue before today, upcoming today through day 7, later after that (BR9). */
export function classifyFollowUp(dueDate: string, today: string): FollowUpBucket {
  const days = differenceInCalendarDays(parseISO(dueDate), parseISO(today));
  if (days < 0) return "overdue";
  if (days <= 7) return "upcoming";
  return "later";
}

export interface GroupedFollowUps<T> {
  overdue: T[];
  upcoming: T[];
}

export function groupFollowUps<T>(
  items: T[],
  getDueDate: (item: T) => string,
  today: string,
): GroupedFollowUps<T> {
  const grouped: GroupedFollowUps<T> = { overdue: [], upcoming: [] };
  for (const item of items) {
    const bucket = classifyFollowUp(getDueDate(item), today);
    if (bucket === "overdue") grouped.overdue.push(item);
    if (bucket === "upcoming") grouped.upcoming.push(item);
  }
  return grouped;
}
