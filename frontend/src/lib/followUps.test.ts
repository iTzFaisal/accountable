import { describe, expect, it } from "vitest";
import { classifyFollowUp, groupFollowUps } from "./followUps";

const TODAY = "2026-11-18";

describe("classifyFollowUp", () => {
  it("puts overdue before today", () => {
    expect(classifyFollowUp("2026-11-17", TODAY)).toBe("overdue");
    expect(classifyFollowUp("2026-11-01", TODAY)).toBe("overdue");
  });

  it("includes today and day seven as upcoming", () => {
    expect(classifyFollowUp("2026-11-18", TODAY)).toBe("upcoming");
    expect(classifyFollowUp("2026-11-25", TODAY)).toBe("upcoming");
  });

  it("excludes day eight and later", () => {
    expect(classifyFollowUp("2026-11-26", TODAY)).toBe("later");
    expect(classifyFollowUp("2026-12-18", TODAY)).toBe("later");
  });
});

describe("groupFollowUps", () => {
  const items = [
    { id: 1, due: "2026-11-15" },
    { id: 2, due: "2026-11-18" },
    { id: 3, due: "2026-11-25" },
    { id: 4, due: "2026-11-26" },
  ];

  it("splits overdue and upcoming and drops later items", () => {
    const grouped = groupFollowUps(items, (item) => item.due, TODAY);
    expect(grouped.overdue.map((item) => item.id)).toEqual([1]);
    expect(grouped.upcoming.map((item) => item.id)).toEqual([2, 3]);
  });

  it("returns empty groups for no items", () => {
    expect(groupFollowUps([], (item: { due: string }) => item.due, TODAY)).toEqual({
      overdue: [],
      upcoming: [],
    });
  });
});
