import { describe, expect, it } from "vitest";
import {
  clampPage,
  parseTableState,
  serializeTableState,
  withPage,
  withSearch,
  withSort,
  withStatus,
  type TableStateOptions,
} from "./tableState";

const OPTIONS: TableStateOptions = {
  sorts: ["name", "stage", "close_date"],
  defaultSort: "name",
  statuses: ["lead", "qualified", "customer"],
};

describe("parseTableState", () => {
  it("returns defaults for an empty URL", () => {
    expect(parseTableState(new URLSearchParams(), OPTIONS)).toEqual({
      q: "",
      sort: "name",
      dir: "asc",
      page: 1,
      status: "all",
    });
  });

  it("parses a full URL", () => {
    const params = new URLSearchParams(
      "q=acme&sort=stage&dir=desc&page=3&status=customer",
    );
    expect(parseTableState(params, OPTIONS)).toEqual({
      q: "acme",
      sort: "stage",
      dir: "desc",
      page: 3,
      status: "customer",
    });
  });

  it("silently falls back on invalid values", () => {
    const params = new URLSearchParams(
      "sort=nonsense&dir=sideways&page=0&status=prospect",
    );
    expect(parseTableState(params, OPTIONS)).toEqual({
      q: "",
      sort: "name",
      dir: "asc",
      page: 1,
      status: "all",
    });
  });

  it("ignores a status when the table has no status filter", () => {
    const params = new URLSearchParams("status=customer");
    expect(
      parseTableState(params, { sorts: ["name"], defaultSort: "name" }).status,
    ).toBe("all");
  });
});

describe("serializeTableState", () => {
  it("omits defaults", () => {
    const params = serializeTableState(
      { q: "", sort: "name", dir: "asc", page: 1, status: "all" },
      OPTIONS,
    );
    expect(params.toString()).toBe("");
  });

  it("writes non-default values and trims the query", () => {
    const params = serializeTableState(
      {
        q: "  acme  ",
        sort: "stage",
        dir: "desc",
        page: 2,
        status: "lead",
      },
      OPTIONS,
    );
    expect(params.get("q")).toBe("acme");
    expect(params.get("sort")).toBe("stage");
    expect(params.get("dir")).toBe("desc");
    expect(params.get("page")).toBe("2");
    expect(params.get("status")).toBe("lead");
  });

  it("round trips through a URL", () => {
    const state = {
      q: "north",
      sort: "close_date",
      dir: "desc" as const,
      page: 4,
      status: "qualified" as const,
    };
    const params = serializeTableState(state, OPTIONS);
    expect(parseTableState(params, OPTIONS)).toEqual(state);
  });
});

describe("state helpers", () => {
  const state = {
    q: "",
    sort: "name",
    dir: "asc" as const,
    page: 5,
    status: "all" as const,
  };

  it("resets the page on search and filter changes", () => {
    expect(withSearch(state, "acme").page).toBe(1);
    expect(withStatus(state, "customer").page).toBe(1);
  });

  it("toggles sorting on the active heading and starts others ascending", () => {
    expect(withSort(state, "name")).toMatchObject({ sort: "name", dir: "desc", page: 1 });
    const descending = { ...state, dir: "desc" as const };
    expect(withSort(descending, "name").dir).toBe("asc");
    expect(withSort(state, "stage")).toMatchObject({ sort: "stage", dir: "asc", page: 1 });
  });

  it("clamps pages to the available range", () => {
    expect(clampPage(0, 3)).toBe(1);
    expect(clampPage(2, 3)).toBe(2);
    expect(clampPage(9, 3)).toBe(3);
    expect(clampPage(1, 0)).toBe(1);
    expect(withPage(state, 0).page).toBe(1);
  });
});
