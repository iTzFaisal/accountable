import type { ContactStatus } from "../api/types";

export type ContactStatusFilter = ContactStatus | "all";
export type SortDirection = "asc" | "desc";

export interface TableState {
  q: string;
  sort: string;
  dir: SortDirection;
  page: number;
  status: ContactStatusFilter;
}

export interface TableStateOptions {
  sorts: readonly string[];
  defaultSort: string;
  statuses?: readonly ContactStatus[];
  defaultStatus?: ContactStatusFilter;
}

const STATUS_VALUES = new Set(["lead", "qualified", "customer"]);

function defaultStatus(options: TableStateOptions): ContactStatusFilter {
  return options.defaultStatus ?? "all";
}

export function parseTableState(
  params: URLSearchParams,
  options: TableStateOptions,
): TableState {
  const sort = params.get("sort");
  const dir = params.get("dir");
  const page = Number(params.get("page"));
  const status = params.get("status");

  let resolvedStatus = defaultStatus(options);
  if (options.statuses && status && STATUS_VALUES.has(status)) {
    if (options.statuses.includes(status as ContactStatus)) {
      resolvedStatus = status as ContactStatus;
    }
  }

  return {
    q: params.get("q") ?? "",
    sort: sort && options.sorts.includes(sort) ? sort : options.defaultSort,
    dir: dir === "desc" ? "desc" : "asc",
    page: Number.isInteger(page) && page > 0 ? page : 1,
    status: resolvedStatus,
  };
}

export function serializeTableState(
  state: TableState,
  options: TableStateOptions,
): URLSearchParams {
  const params = new URLSearchParams();
  const q = state.q.trim();
  if (q) params.set("q", q);
  if (state.sort !== options.defaultSort) params.set("sort", state.sort);
  if (state.dir !== "asc") params.set("dir", state.dir);
  if (state.page > 1) params.set("page", String(state.page));
  if (state.status !== defaultStatus(options)) params.set("status", state.status);
  return params;
}

export function withSearch(state: TableState, q: string): TableState {
  return { ...state, q, page: 1 };
}

export function withStatus(
  state: TableState,
  status: ContactStatusFilter,
): TableState {
  return { ...state, status, page: 1 };
}

export function withSort(state: TableState, sort: string): TableState {
  if (state.sort === sort) {
    return { ...state, dir: state.dir === "asc" ? "desc" : "asc", page: 1 };
  }
  return { ...state, sort, dir: "asc", page: 1 };
}

export function withPage(state: TableState, page: number): TableState {
  return { ...state, page: Math.max(1, Math.round(page)) };
}

export function clampPage(page: number, pages: number): number {
  return Math.min(Math.max(1, page), Math.max(1, pages));
}
