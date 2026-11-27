import { describe, expect, it } from "vitest";
import {
  dueLabel,
  formatDateInput,
  formatDetailDate,
  formatDetailStamp,
  formatMonthLabel,
  formatRelative,
  formatTableDate,
  fromDateTimeInput,
  isDateTimeInput,
  lateLabel,
  toDateTimeInput,
  todayLocal,
} from "./dates";

/** The browser's local wall-clock reading of an instant, as datetime-local text. */
function localInput(instant: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return (
    `${instant.getFullYear()}-${pad(instant.getMonth() + 1)}-${pad(instant.getDate())}` +
    `T${pad(instant.getHours())}:${pad(instant.getMinutes())}`
  );
}

const TODAY = "2026-11-18";

describe("formatTableDate", () => {
  it("omits the year in the current year", () => {
    expect(formatTableDate("2026-01-15", TODAY)).toBe("15 Jan");
    expect(formatTableDate("2026-11-18", TODAY)).toBe("18 Nov");
  });

  it("includes the year in another year", () => {
    expect(formatTableDate("2027-01-15", TODAY)).toBe("15 Jan 2027");
    expect(formatTableDate("2025-12-31", TODAY)).toBe("31 Dec 2025");
  });
});

describe("formatDetailDate", () => {
  it("spells the weekday and month", () => {
    expect(formatDetailDate("2027-01-15")).toBe("Friday 15 January 2027");
    expect(formatDetailDate("2026-11-18")).toBe("Wednesday 18 November 2026");
  });
});

describe("formatRelative", () => {
  const now = "2026-11-18T14:30:00";

  it("uses minutes and hours inside a day", () => {
    expect(formatRelative("2026-11-18T14:29:30", now)).toBe("Just now");
    expect(formatRelative("2026-11-18T14:25:00", now)).toBe("5 minutes ago");
    expect(formatRelative("2026-11-18T13:30:00", now)).toBe("1 hour ago");
    expect(formatRelative("2026-11-18T12:30:00", now)).toBe("2 hours ago");
  });

  it("uses Yesterday with the time", () => {
    expect(formatRelative("2026-11-17T14:30:00", now)).toBe("Yesterday, 14:30");
  });

  it("uses days inside seven days", () => {
    expect(formatRelative("2026-11-15T10:00:00", now)).toBe("3 days ago");
  });

  it("uses a date and time beyond seven days", () => {
    expect(formatRelative("2026-11-10T14:30:00", now)).toBe("10 Nov, 14:30");
    expect(formatRelative("2025-12-10T14:30:00", now)).toBe("10 Dec 2025, 14:30");
  });
});

describe("dueLabel", () => {
  it("names today, tomorrow and the weekday", () => {
    expect(dueLabel("2026-11-18", TODAY)).toBe("Today");
    expect(dueLabel("2026-11-19", TODAY)).toBe("Tomorrow");
    expect(dueLabel("2026-11-20", TODAY)).toBe("Friday");
    expect(dueLabel("2026-11-24", TODAY)).toBe("Tuesday");
  });

  it("falls back to a date beyond the week", () => {
    expect(dueLabel("2026-11-26", TODAY)).toBe("26 Nov");
    expect(dueLabel("2027-01-04", TODAY)).toBe("4 Jan 2027");
  });

  it("describes overdue dates", () => {
    expect(dueLabel("2026-11-17", TODAY)).toBe("Yesterday");
    expect(dueLabel("2026-11-15", TODAY)).toBe("3 days overdue");
    expect(dueLabel("2026-10-28", TODAY)).toBe("21 days overdue");
  });
});

describe("lateLabel", () => {
  it("counts days late with singular and plural", () => {
    expect(lateLabel("2026-11-17", TODAY)).toBe("1 day late");
    expect(lateLabel("2026-11-15", TODAY)).toBe("3 days late");
    expect(lateLabel("2026-11-18", TODAY)).toBe("0 days late");
  });
});

describe("formatMonthLabel", () => {
  it("uses three letters", () => {
    expect(formatMonthLabel("2026-11")).toBe("Nov");
    expect(formatMonthLabel("2026-01")).toBe("Jan");
  });
});

describe("UTC times (BR18)", () => {
  it("shows a Z time in the browser's timezone", () => {
    const stored = "2026-11-18T10:30:00Z";
    expect(toDateTimeInput(stored)).toBe(localInput(new Date(stored)));
  });

  it("sends a local form time as UTC with an offset", () => {
    const local = "2026-11-18T14:30";
    const [date, time] = local.split("T");
    const [year, month, day] = date.split("-").map(Number);
    const [hours, minutes] = time.split(":").map(Number);
    const instant = new Date(year, month - 1, day, hours, minutes);
    expect(fromDateTimeInput(local)).toBe(instant.toISOString().replace(".000Z", "Z"));
    expect(fromDateTimeInput(local)).toMatch(/^2026-11-1[789]T\d{2}:30:00Z$/);
  });

  it("round-trips a stored time through the form to the same instant", () => {
    for (const stored of ["2026-11-18T10:30:00Z", "2026-03-29T01:15:00Z", "2026-12-31T23:59:00Z"]) {
      expect(fromDateTimeInput(toDateTimeInput(stored))).toBe(stored);
    }
  });

  it("measures relative times between instants, whatever the offsets", () => {
    expect(formatRelative("2026-11-18T10:30:00Z", "2026-11-18T13:30:00+03:00")).toBe("Just now");
    const earlier = new Date(2026, 10, 18, 10, 30).toISOString();
    const later = new Date(2026, 10, 18, 12, 30).toISOString();
    expect(earlier).toMatch(/Z$/);
    expect(formatRelative(earlier, later)).toBe("2 hours ago");
  });

  it("accepts only complete form times", () => {
    expect(isDateTimeInput("2026-11-18T14:30")).toBe(true);
    expect(isDateTimeInput("")).toBe(false);
    expect(isDateTimeInput("2026-11-18")).toBe(false);
    expect(isDateTimeInput("2026-13-40T99:99")).toBe(false);
  });
});

describe("calendar dates", () => {
  it("never shift, whatever the timezone", () => {
    for (const day of ["2026-01-01", "2026-03-29", "2026-11-18", "2026-12-31"]) {
      expect(formatDateInput(day)).toBe(day);
    }
    expect(formatDetailDate("2026-01-01")).toBe("Thursday 1 January 2026");
    expect(formatDetailStamp("2026-12-31")).toBe("31 Dec 2026");
    expect(formatTableDate("2026-12-31", "2026-01-01")).toBe("31 Dec");
  });

  it("gives the browser's own date for today", () => {
    expect(todayLocal()).toBe(localInput(new Date()).slice(0, 10));
  });
});
