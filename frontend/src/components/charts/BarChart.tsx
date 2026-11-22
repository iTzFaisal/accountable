import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DashboardMonth } from "../../api/types";
import { formatMoney } from "../../lib/money";
import { ChartFrame } from "./ChartFrame";

export function barSummary(months: DashboardMonth[]): string {
  const total = months.reduce((sum, month) => sum + month.deals_won, 0);
  if (total === 0) return "No deals won in the last 12 months.";
  const best = months.reduce((leader, month) =>
    month.deals_won > leader.deals_won ? month : leader,
  );
  const latest = months[months.length - 1];
  return `${total} ${total === 1 ? "deal" : "deals"} won in the last 12 months. ${best.label} was the strongest month with ${best.deals_won}. ${latest.label} stands at ${latest.deals_won}.`;
}

export function BarChart({ months }: { months: DashboardMonth[] }) {
  const total = months.reduce((sum, month) => sum + month.deals_won, 0);
  const rows = months.map((month) => [
    `${month.label} ${month.month.slice(0, 4)}`,
    month.deals_won,
  ]);
  return (
    <ChartFrame
      title="Deals won"
      subtitle="Last 12 months"
      stat={
        <div className="text-right">
          <span className="block text-[10.5px] text-ink-muted">Total won</span>
          <strong className="mono block text-[15px] font-medium">{total}</strong>
        </div>
      }
      summary={barSummary(months)}
      caption="Deals won per month"
      columns={["Month", "Deals won"]}
      rows={rows}
      empty={
        total === 0 ? (
          <p className="py-16 text-center text-[13px] text-ink-muted">No deals won yet.</p>
        ) : undefined
      }
    >
      <div className="h-[290px] w-full">
        <ResponsiveContainer width="100%" height="100%">
          <RechartsBarChart data={months} margin={{ top: 12, right: 4, left: -12, bottom: 0 }}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="label"
              axisLine={false}
              tickLine={false}
              tick={{ fill: "var(--ink-muted)", fontSize: 12, fontFamily: "JetBrains Mono" }}
            />
            <YAxis
              allowDecimals={false}
              domain={[0, "dataMax"]}
              axisLine={false}
              tickLine={false}
              width={32}
              tick={{ fill: "var(--ink-muted)", fontSize: 11, fontFamily: "JetBrains Mono" }}
            />
            <Tooltip content={<ChartTooltip />} cursor={{ fill: "var(--chart-cursor)" }} />
            <Bar
              dataKey="deals_won"
              name="Deals won"
              fill="var(--stage-new)"
              radius={[4, 4, 0, 0]}
              maxBarSize={44}
              isAnimationActive={false}
            />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

function ChartTooltip({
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
        {payload[0].value} {payload[0].value === 1 ? "deal" : "deals"} won
      </p>
    </div>
  );
}

export function RevenueTooltip({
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
