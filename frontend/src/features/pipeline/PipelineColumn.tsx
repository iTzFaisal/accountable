import { Fragment } from "react";
import { useDroppable } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { Plus } from "lucide-react";
import type { Deal, PipelineColumn as PipelineColumnType, StageKey } from "../../api/types";
import { formatMoney } from "../../lib/money";
import { stageInfo } from "../../lib/stages";
import { Button } from "../../components/ui/Button";
import { SortableDealCard } from "./DealCard";
import { cn } from "../../lib/cn";

export interface CardActions {
  onEdit: (deal: Deal) => void;
  onDelete: (deal: Deal) => void;
  onMoveUp: (deal: Deal, index: number) => void;
  onMoveDown: (deal: Deal, index: number) => void;
  onMoveToStage: (deal: Deal, stage: StageKey) => void;
}

export function InsertionLine() {
  return (
    <div
      aria-hidden="true"
      className="my-1 h-0.5 rounded-full border-t-2 border-dashed border-primary"
    />
  );
}

export function PipelineColumn({
  column,
  today,
  actions,
  indicatorIndex,
  onAdd,
}: {
  column: PipelineColumnType;
  today: string;
  actions: CardActions;
  indicatorIndex: number | null;
  onAdd: () => void;
}) {
  const info = stageInfo(column.stage);
  const { setNodeRef, isOver } = useDroppable({
    id: `column-${column.stage}`,
    data: { type: "column", stage: column.stage },
  });

  return (
    <section
      ref={setNodeRef}
      aria-label={`${column.label} column`}
      className={cn(
        "flex w-[300px] shrink-0 flex-col rounded-[20px] bg-surface-muted p-3",
        isOver && "bg-surface-muted/80",
      )}
    >
      <header
        className={cn(
          "rounded-[12px] px-2.5 py-2.5",
          !column.is_open && "bg-transparent",
        )}
        style={
          column.is_open
            ? {
                backgroundColor: `color-mix(in srgb, ${info.hex} 13%, #ffffff)`,
              }
            : undefined
        }
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-[14px] font-semibold text-ink">{column.label}</h2>
          <span className="mono rounded-full bg-surface px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            {column.deal_count}
          </span>
        </div>
        <p
          className={cn(
            "mono mt-2 text-[21px] font-medium leading-none tracking-[-0.035em]",
            column.is_open ? "text-ink" : "text-ink-muted",
          )}
        >
          {formatMoney(column.value_cents)}
        </p>
        {column.is_open ? (
          <>
            <p className="mt-1 text-[11px] text-ink-muted">
              Expected {formatMoney(column.expected_cents)}
            </p>
            <div
              aria-hidden="true"
              className="mt-2.5 h-1 overflow-hidden rounded-full bg-ink/[0.12]"
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: `${Math.min(100, stageInfo(column.stage).probability)}%`,
                  backgroundColor: info.hex,
                }}
              />
            </div>
          </>
        ) : (
          <p className="mt-1 text-[11px] text-ink-muted">Closed deals</p>
        )}
      </header>

      <SortableContext
        items={column.deals.map((deal) => `deal-${deal.id}`)}
        strategy={verticalListSortingStrategy}
      >
        <div className="mt-2.5 flex min-h-[80px] flex-1 flex-col gap-2.5">
          {column.deals.map((deal, index) => (
            <Fragment key={deal.id}>
              {indicatorIndex === index ? <InsertionLine /> : null}
              <SortableDealCard
                deal={deal}
                today={today}
                index={index}
                count={column.deals.length}
                onEdit={() => actions.onEdit(deal)}
                onDelete={() => actions.onDelete(deal)}
                onMoveUp={() => actions.onMoveUp(deal, index)}
                onMoveDown={() => actions.onMoveDown(deal, index)}
                onMoveToStage={(stage) => actions.onMoveToStage(deal, stage)}
              />
            </Fragment>
          ))}
          {indicatorIndex !== null && indicatorIndex >= column.deals.length ? (
            <InsertionLine />
          ) : null}
          {column.deals.length === 0 && indicatorIndex === null ? (
            <p className="px-2 py-4 text-center text-[12px] text-ink-muted">
              No deals
            </p>
          ) : null}
        </div>
      </SortableContext>

      <div className="pt-2.5">
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-center text-info-text"
          onClick={onAdd}
        >
          <Plus aria-hidden="true" className="h-4 w-4" />
          Add deal
        </Button>
      </div>
    </section>
  );
}
