import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

export function ChartFrame({
  title,
  subtitle,
  stat,
  summary,
  caption,
  columns,
  rows,
  children,
  empty,
  className,
  summaryClassName,
}: {
  title: string;
  subtitle?: string;
  stat?: ReactNode;
  summary: string;
  caption: string;
  columns: string[];
  rows: (string | number)[][];
  children: ReactNode;
  empty?: ReactNode;
  className?: string;
  summaryClassName?: string;
}) {
  return (
    <section className={cn("panel flex h-full flex-col", className)}>
      <div className="flex items-start justify-between gap-4 px-6 pb-2 pt-6">
        <div>
          <h2 className="panel-title">{title}</h2>
          {subtitle ? (
            <p className="mt-0.5 text-[12px] text-ink-muted">{subtitle}</p>
          ) : null}
        </div>
        {stat}
      </div>
      <div className="flex-1 px-6 pb-6">
        {empty ?? children}
        <p
          className={cn(
            "mt-2 max-w-[74ch] text-[12px] leading-5 text-ink-muted",
            summaryClassName,
          )}
        >
          {summary}
        </p>
        <table className="sr-only">
          <caption>{caption}</caption>
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column} scope="col">
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.join("|")}>
                {row.map((cell, index) => (
                  <td key={index}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
