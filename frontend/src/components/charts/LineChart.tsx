import {
  Area,
  AreaChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardMonth } from "../../api/types";
import { formatCompactMoney, formatMoney } from "../../lib/money";
import { ChartFrame } from "./ChartFrame";

export function revenueSummary(months: DashboardMonth[]): string {
  const total = months.reduce((sum, month) => sum + month.revenue_cents, 0);
  if (total === 0) return "No revenue won in the last 12 months.";
  const best = months.reduce((leader, month) =>
    month.revenue_cents > leader.revenue_cents ? month : leader,
  );
  const latest = months[months.length - 1];
  return `Revenue won each month totals ${formatMoney(total)}. ${best.label} was the highest at ${formatMoney(best.revenue_cents)}. ${latest.label} stands at ${formatMoney(latest.revenue_cents)} from ${latest.deals_won} ${latest.deals_won === 1 ? "deal" : "deals"}.`;
}

export function LineChart({ months }: { months: DashboardMonth[] }) {
  const total = months.reduce((sum, month) => sum + month.revenue_cents, 0);
  const rows = months.map((month) => [
    `${month.label} ${month.month.slice(0, 4)}`,
    formatMoney(month.revenue_cents),
  ]);
  return (
    <ChartFrame
      title="Revenue won"
      subtitle="Last 12 months"
      stat={
        <div className="text-right">
          <span className="block text-[10.5px] text-ink-muted">Total won</span>
          <strong className="mono block text-[15px] font-medium">{formatMoney(total)}</strong>
        </div>
      }
      summary={revenueSummary(months)}
      caption="Revenue won per month"
      columns={["Month", "Revenue"]}
      rows={rows}
      empty={
        total === 0 ? (
          <p className="py-16 text-center text-[13px] text-ink-muted">No revenue won yet.</p>
        ) : undefined
      }
    >
      <div className="h-[250px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={months} margin={{ top: 12, right: 8, left: -4, bottom: 0 }}>
            <defs>
              <linearGradient id="seaFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--stage-qualified)" stopOpacity={0.18} />
                <stop offset="100%" stopColor="var(--stage-qualified)" stopOpacity={0.01} />
              </linearGradient>
            </defs>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--ink-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
            />
            <YAxis
              axisLine={false}
              tickLine={false}
              width={52}
              tickFormatter={(value: number) => formatCompactMoney(value)}
              tick={{ fill: "var(--ink-muted)", fontSize: 11, fontFamily: "JetBrains Mono" }}
            />
            <Tooltip content={<LineTooltip />} cursor={{ stroke: "var(--control-line)" }} />
            <Area
              type="linear"
              dataKey="revenue_cents"
              name="Revenue won"
              stroke="var(--stage-qualified)"
              strokeWidth={2.5}
              fill="url(#seaFill)"
              dot={{
                r: 4,
                fill: "var(--surface)",
                stroke: "var(--stage-qualified)",
                strokeWidth: 2,
              }}
              activeDot={{
                r: 5,
                fill: "var(--stage-qualified)",
                stroke: "var(--surface)",
                strokeWidth: 2,
              }}
              isAnimationActive={false}
            >
              <LabelList
                dataKey="revenue_cents"
                content={
                  <LatestCallout
                    lastIndex={months.length - 1}
                    label={months[months.length - 1]?.label ?? ""}
                  />
                }
              />
            </Area>
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

function LatestCallout({
  x,
  y,
  index,
  lastIndex,
  label,
  value,
}: {
  x?: number | string;
  y?: number | string;
  index?: number;
  lastIndex: number;
  label: string;
  value?: number | string;
}) {
  if (index !== lastIndex || x === undefined || y === undefined) return null;
  return (
    <text
      x={Number(x) - 8}
      y={Number(y) + 22}
      textAnchor="end"
      fill="var(--ink-muted)"
      fontSize={10.5}
      fontFamily="JetBrains Mono"
      fontWeight={500}
    >
      {label} {formatMoney(Number(value ?? 0))}
    </text>
  );
}

function LineTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value: number }[];
  label?: string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-[10px] border border-line bg-surface-raised px-3 py-2 shadow-floating">
      <p className="text-[11px] font-semibold text-ink-muted">{label}</p>
      <p className="mono mt-0.5 text-[13px] font-medium text-ink">
        {formatMoney(payload[0].value)}
      </p>
    </div>
  );
}
