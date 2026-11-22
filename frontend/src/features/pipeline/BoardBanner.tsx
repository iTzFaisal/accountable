import { Plus } from "lucide-react";
import type { PipelineData } from "../../api/types";
import { formatDetailDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { Button } from "../../components/ui/Button";
import { ThemeToggle } from "../../components/layout/ThemeToggle";

export function BoardBanner({ data, onNew }: { data: PipelineData; onNew: () => void }) {
  const won = data.columns.find((column) => column.stage === "won");
  const lost = data.columns.find((column) => column.stage === "lost");
  return (
    <section
      aria-label="Pipeline totals"
      className="mb-5 rounded-[24px] bg-sidebar px-7 py-6 text-ink-on-dark shadow-panel"
    >
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-banner-strong">
            Pipeline
          </h1>
          <p className="serif mt-1 text-[20px] text-ink-on-dark/75">
            Every open deal, stage by stage.
          </p>
        </div>
        <div className="flex items-center gap-6">
          <span className="mono text-[11.5px] text-ink-on-dark/60">
            {formatDetailDate(data.today)}
          </span>
          <Button onClick={onNew}>
            <Plus aria-hidden="true" className="h-4 w-4" />
            New deal
          </Button>
          <ThemeToggle tone="banner" />
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-end gap-x-11 gap-y-4">
        <div>
          <p className="text-[11px] font-semibold text-ink-on-dark/66">Open pipeline</p>
          <p className="mono mt-1 text-[27px] font-medium leading-none text-banner-strong">
            {formatMoney(data.totals.open_value_cents)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-ink-on-dark/66">Expected revenue</p>
          <p className="mono mt-1 text-[27px] font-medium leading-none text-primary">
            {formatMoney(data.totals.open_expected_cents)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold text-ink-on-dark/66">Open deals</p>
          <p className="mono mt-1 text-[27px] font-medium leading-none text-banner-strong">
            {data.totals.open_deals}
          </p>
        </div>
        <div className="ml-auto flex items-end gap-7">
          <div className="text-right">
            <p className="text-[11px] text-ink-on-dark/60">Won</p>
            <p className="mono mt-0.5 text-[12px] font-medium text-ink-on-dark">
              {won?.deal_count ?? 0} · {formatMoney(won?.value_cents ?? 0)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-[11px] text-ink-on-dark/60">Lost</p>
            <p className="mono mt-0.5 text-[12px] font-medium text-ink-on-dark">
              {lost?.deal_count ?? 0} · {formatMoney(lost?.value_cents ?? 0)}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
