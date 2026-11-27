import { differenceInCalendarDays, format, isSameYear, isValid, parseISO } from "date-fns";

/**
 * Times arrive as UTC text ending in `Z` and become that instant, shown in the
 * browser's timezone. Calendar dates (`YYYY-MM-DD`) and months (`YYYY-MM`) have no
 * offset, so parseISO reads them as local calendar days and they never shift.
 */
function parse(value: string | Date): Date {
  return typeof value === "string" ? parseISO(value) : value;
}

/** Table dates: 15 Jan this year, 15 Jan 2027 otherwise. */
export function formatTableDate(value: string, today: string | Date): string {
  const date = parse(value);
  const reference = parse(today);
  return isSameYear(date, reference) ? format(date, "d MMM") : format(date, "d MMM yyyy");
}

/** Detail dates: Friday 15 January 2027. */
export function formatDetailDate(value: string): string {
  return format(parse(value), "EEEE d MMMM yyyy");
}

/** Created dates on detail panels: 15 Jan 2027. */
export function formatDetailStamp(value: string): string {
  return format(parse(value), "d MMM yyyy");
}

/** Activity timestamps: "2 hours ago", "Yesterday, 14:30" or "12 Nov, 14:30". */
export function formatRelative(value: string, now: string | Date): string {
  const date = parse(value);
  const reference = parse(now);
  const seconds = Math.max(0, Math.floor((reference.getTime() - date.getTime()) / 1000));

  if (seconds < 60) return "Just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes} ${minutes === 1 ? "minute" : "minutes"} ago`;
  if (format(date, "yyyy-MM-dd") !== format(reference, "yyyy-MM-dd")) {
    const days = differenceInCalendarDays(reference, date);
    if (days === 1) return `Yesterday, ${format(date, "HH:mm")}`;
    if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  } else {
    const hours = Math.floor(minutes / 60);
    return `${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  }
  const days = differenceInCalendarDays(reference, date);
  if (days < 7) return `${days} ${days === 1 ? "day" : "days"} ago`;
  return isSameYear(date, reference)
    ? format(date, "d MMM, HH:mm")
    : format(date, "d MMM yyyy, HH:mm");
}

/** Follow-up labels: Today, Tomorrow, a weekday, a date, or an overdue label. */
export function dueLabel(due: string, today: string): string {
  const dueDate = parse(due);
  const reference = parse(today);
  const days = differenceInCalendarDays(dueDate, reference);
  if (days < 0) {
    if (days === -1) return "Yesterday";
    return `${Math.abs(days)} days overdue`;
  }
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  if (days <= 7) return format(dueDate, "EEEE");
  return formatTableDate(due, today);
}

export function lateDays(closeDate: string, today: string): number {
  return Math.max(0, differenceInCalendarDays(parse(today), parse(closeDate)));
}

export function lateLabel(closeDate: string, today: string): string {
  const days = lateDays(closeDate, today);
  return `${days} ${days === 1 ? "day" : "days"} late`;
}

export function formatMonthLabel(value: string): string {
  return format(parse(value), "MMM");
}

/** A stored UTC time as the local value for datetime-local inputs: 2026-11-18T14:30. */
export function toDateTimeInput(value: string | Date): string {
  return format(parse(value), "yyyy-MM-dd'T'HH:mm");
}

/** Whether a datetime-local value is a real local date and time. */
export function isDateTimeInput(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(value) && isValid(parseISO(value));
}

/**
 * A datetime-local value (2026-11-18T14:30, the browser's time) as UTC text with an
 * offset for the API, to the second: 2026-11-18T11:30:00Z in a +03:00 timezone (BR18).
 */
export function fromDateTimeInput(value: string): string {
  return parseISO(value)
    .toISOString()
    .replace(/\.\d{3}Z$/, "Z");
}

export function nowDateTimeInput(): string {
  return format(new Date(), "yyyy-MM-dd'T'HH:mm");
}

/** The browser's own calendar date, used until the server's today has loaded. */
export function todayLocal(): string {
  return format(new Date(), "yyyy-MM-dd");
}

export function formatDateInput(value: string): string {
  return format(parse(value), "yyyy-MM-dd");
}
