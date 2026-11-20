import type { FunnelStage } from "../../api/types";
import { formatMoney } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { ChartFrame } from "./ChartFrame";

export function funnelSummary(funnel: FunnelStage[]): string {
  const total = funnel[0]?.value_cents ?? 0;
  if (total === 0) return "No open pipeline yet.";
  return funnel
    .map(
      (stage) =>
        `${stage.label} holds ${formatMoney(stage.value_cents)} across ${stage.deal_count} ${stage.deal_count === 1 ? "deal" : "deals"}`,
    )
    .join(". ")
    .concat(".");
}

export function Funnel({ funnel }: { funnel: FunnelStage[] }) {
  const total = funnel[0]?.value_cents ?? 0;
  const rows = funnel.map((stage) => [
    stage.label,
    stage.deal_count,
    formatMoney(stage.value_cents),
    total > 0 ? `${Math.round((stage.value_cents / total) * 100)}%` : "—",
  ]);
  return (
    <ChartFrame
      title="Pipeline by stage"
      subtitle="Open deals only, cumulative"
      stat={
        <div className="text-right">
          <span className="block text-[10.5px] text-ink-muted">Open</span>
          <strong className="mono block text-[15px] font-medium">
            {formatMoney(total)}
          </strong>
        </div>
      }
      summary={funnelSummary(funnel)}
      summaryClassName="sr-only"
      caption="Open pipeline by stage"
      columns={["Stage", "Deals", "Value", "Share of New value"]}
      rows={rows}
      empty={
        total === 0 ? (
          <p className="py-16 text-center text-[13px] text-ink-muted">
            No open deals yet.
          </p>
        ) : undefined
      }
    >
      <div className="space-y-3 pt-3">
        {funnel.map((stage, index) => {
          const info = stageInfo(stage.stage);
          const share = total > 0 ? stage.value_cents / total : 0;
          const height = Math.max(35, 44 - index * 3);
          return (
            <div key={stage.stage}>
              <div className="flex items-center justify-between gap-2 text-[12px]">
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: info.hex }}
                  />
                  <span className="font-semibold text-ink">{stage.label}</span>
                  <span className="text-ink-muted">
                    {stage.deal_count} {stage.deal_count === 1 ? "deal" : "deals"}
                  </span>
                </span>
                <span className="mono text-[12px] text-ink-muted">
                  {total > 0 ? `${Math.round(share * 100)}%` : "—"}
                </span>
              </div>
              <div
                className="mt-1.5 overflow-hidden rounded-[8px]"
                style={{ height }}
              >
                <div
                  className="flex h-full items-center justify-end rounded-[8px] px-3 text-[12.5px] font-semibold text-ink"
                  style={{
                    width: `${Math.max(share * 100, stage.value_cents === 0 ? 0 : 8)}%`,
                    backgroundColor: info.hex,
                    minWidth: stage.value_cents > 0 ? 78 : 0,
                  }}
                >
                  <span className="mono whitespace-nowrap">
                    {formatMoney(stage.value_cents)}
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </ChartFrame>
  );
}
