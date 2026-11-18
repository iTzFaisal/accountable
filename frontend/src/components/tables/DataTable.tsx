import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { SkeletonRows } from "../ui/Panel";
import { SortButton } from "../ui/SortButton";
import { EmptyState } from "../ui/EmptyState";

export interface DataColumn<T> {
  id: string;
  label: string;
  sortKey?: string;
  render: (row: T) => ReactNode;
  className?: string;
  headerClassName?: string;
}

export interface DataTableProps<T> {
  columns: DataColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => number | string;
  sort: string;
  dir: "asc" | "desc";
  onSort: (sortKey: string) => void;
  loading?: boolean;
  empty: ReactNode;
  noMatch?: ReactNode;
  noMatchActive?: boolean;
  footer?: ReactNode;
  caption: string;
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  sort,
  dir,
  onSort,
  loading = false,
  empty,
  noMatch,
  noMatchActive = false,
  footer,
  caption,
}: DataTableProps<T>) {
  if (loading && rows.length === 0) {
    return (
      <div>
        <SkeletonRows rows={6} />
      </div>
    );
  }

  if (rows.length === 0) {
    return <div>{noMatchActive && noMatch ? noMatch : empty}</div>;
  }

  return (
    <div>
      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="bg-surface-muted/65">
              {columns.map((column) => {
                const active = column.sortKey === sort;
                return (
                  <th
                    key={column.id}
                    scope="col"
                    aria-sort={
                      active ? (dir === "asc" ? "ascending" : "descending") : "none"
                    }
                    className={cn(
                      "h-10 whitespace-nowrap px-3 first:pl-6 last:pr-6",
                      column.headerClassName,
                    )}
                  >
                    {column.sortKey ? (
                      <SortButton
                        label={column.label}
                        active={active}
                        direction={dir}
                        onClick={() => onSort(column.sortKey as string)}
                      />
                    ) : (
                      <span className="table-heading text-ink-muted">
                        {column.label}
                      </span>
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={getRowKey(row)}
                className="h-[52px] border-t border-line transition-colors hover:bg-[#f7fafa]"
              >
                {columns.map((column) => (
                  <td
                    key={column.id}
                    className={cn(
                      "whitespace-nowrap px-3 align-middle first:pl-6 last:pr-6",
                      column.className,
                    )}
                  >
                    {column.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {footer}
    </div>
  );
}

export function NoMatch({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <EmptyState kind="no-match" title={title} description={description} action={action} />
  );
}
