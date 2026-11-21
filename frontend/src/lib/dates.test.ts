import { describe, expect, it } from "vitest";
import {
  dueLabel,
  formatDetailDate,
  formatMonthLabel,
  formatRelative,
  formatTableDate,
  lateLabel,
} from "./dates";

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
