import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { User } from "lucide-react";
import type { Deal, StageKey } from "../../api/types";
import { formatTableDate, lateLabel } from "../../lib/dates";
import { formatMoney } from "../../lib/money";
import { LatePill } from "../../components/ui/Badge";
import { CardMenu } from "./CardMenu";
import { cn } from "../../lib/cn";

export function DealCardView({
  deal,
  today,
  menu,
  dragging = false,
  overlay = false,
}: {
  deal: Deal;
  today: string;
  menu?: React.ReactNode;
  dragging?: boolean;
  overlay?: boolean;
}) {
  return (
    <article
      className={cn(
        "rounded-[20px] bg-surface p-3.5 shadow-[0_1px_2px_rgba(7,59,76,0.05)] transition-shadow",
        (deal.stage === "won" || deal.stage === "lost") && !overlay && "opacity-90",
        dragging && "opacity-35",
        overlay && "rotate-1 shadow-[0_18px_40px_rgba(7,59,76,0.18)]",
        "cursor-grab active:cursor-grabbing",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-[13.5px] font-semibold leading-[1.3] text-ink">{deal.name}</h3>
        {menu}
      </div>
      <p className="mt-0.5 truncate text-[11.5px] text-ink-muted">
        {deal.organization?.name ?? "—"}
      </p>
      <p className="mono mt-2.5 text-[15px] font-medium leading-none text-ink">
        {formatMoney(deal.value_cents)}
      </p>
      <div className="mt-1.5 flex flex-wrap items-center gap-2">
        {deal.is_late ? <LatePill label={lateLabel(deal.close_date, today)} /> : null}
        <span className="mono text-[11px] text-ink-muted">
          {deal.probability}% · {formatTableDate(deal.close_date, today)}
        </span>
      </div>
      <div className="mt-2.5 flex items-center gap-1.5 border-t border-line pt-2 text-[11px] text-ink-muted">
        <User aria-hidden="true" className="h-3 w-3" />
        <span className="truncate">
          {deal.main_contact?.name ?? "No main contact"}
        </span>
      </div>
    </article>
  );
}

export function SortableDealCard({
  deal,
  today,
  index,
  count,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  onMoveToStage,
}: {
  deal: Deal;
  today: string;
  index: number;
  count: number;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToStage: (stage: StageKey) => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: `deal-${deal.id}`,
    data: { type: "card", stage: deal.stage, index, dealId: deal.id },
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
      }}
      {...attributes}
      {...listeners}
      tabIndex={-1}
      data-testid={`deal-card-${deal.id}`}
    >
      <DealCardView
        deal={deal}
        today={today}
        dragging={isDragging}
        menu={
          <CardMenu
            deal={deal}
            index={index}
            count={count}
            onEdit={onEdit}
            onDelete={onDelete}
            onMoveUp={onMoveUp}
            onMoveDown={onMoveDown}
            onMoveToStage={onMoveToStage}
          />
        }
      />
    </div>
  );
}
