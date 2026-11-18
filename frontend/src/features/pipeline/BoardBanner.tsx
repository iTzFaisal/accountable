import { Plus } from "lucide-react";
import type { PipelineData } from "../../api/types";
import { formatDetailDate } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { Button } from "../../components/ui/Button";

export function BoardBanner({
  data,
  onNew,
}: {
  data: PipelineData;
  onNew: () => void;
}) {
  const won = data.columns.find((column) => column.stage === "won");
  const lost = data.columns.find((column) => column.stage === "lost");
  return (
    <section
      aria-label="Pipeline totals"
      className="mb-5 rounded-[20px] bg-sidebar px-7 py-6 text-ink-on-dark shadow-panel"
    >
      <div className="flex items-start justify-between gap-6">
        <div>
          <h1 className="text-[28px] font-semibold leading-tight tracking-[-0.025em] text-white">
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
        </div>
      </div>
      <div className="mt-6 flex flex-wrap items-end gap-x-12 gap-y-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-on-dark/60">
            Open pipeline
          </p>
          <p className="mono mt-1 text-[26px] font-medium leading-none text-white">
            {formatMoney(data.totals.open_value_cents)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-on-dark/60">
            Expected revenue
          </p>
          <p className="mono mt-1 text-[26px] font-medium leading-none text-primary">
            {formatMoney(data.totals.open_expected_cents)}
          </p>
        </div>
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-on-dark/60">
            Open deals
          </p>
          <p className="mono mt-1 text-[26px] font-medium leading-none text-white">
            {data.totals.open_deals}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-6 rounded-[12px] bg-white/[0.06] px-4 py-2.5 text-[12px]">
          <span>
            Won{" "}
            <strong className="mono ml-1 font-medium text-white">
              {won?.deal_count ?? 0} · {formatMoney(won?.value_cents ?? 0)}
            </strong>
          </span>
          <span>
            Lost{" "}
            <strong className="mono ml-1 font-medium text-white">
              {lost?.deal_count ?? 0} · {formatMoney(lost?.value_cents ?? 0)}
            </strong>
          </span>
        </div>
      </div>
    </section>
  );
}
