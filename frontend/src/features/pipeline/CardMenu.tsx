import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import {
  ArrowDown,
  ArrowUp,
  ChevronRight,
  EllipsisVertical,
  MoveRight,
  Pencil,
  Trash2,
} from "lucide-react";
import type { Deal, StageKey } from "../../api/types";
import { STAGES, stageLabel } from "../../lib/stages";

const itemClass =
  "flex cursor-pointer items-center gap-2 rounded-[8px] px-2.5 py-2 text-[13px] text-ink outline-none data-[highlighted]:bg-surface-muted data-[disabled]:pointer-events-none data-[disabled]:opacity-40";

export function CardMenu({
  deal,
  index,
  count,
  onEdit,
  onDelete,
  onMoveUp,
  onMoveDown,
  onMoveToStage,
}: {
  deal: Deal;
  index: number;
  count: number;
  onEdit: () => void;
  onDelete: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onMoveToStage: (stage: StageKey) => void;
}) {
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          type="button"
          aria-label={`Actions for ${deal.name}`}
          onPointerDown={(event) => event.stopPropagation()}
          className="grid h-8 w-8 shrink-0 place-items-center rounded-[9px] text-ink-muted transition-colors hover:bg-ink/[0.06] hover:text-ink"
        >
          <EllipsisVertical aria-hidden="true" className="h-4 w-4" />
        </button>
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content
          align="end"
          sideOffset={4}
          className="z-50 min-w-[180px] rounded-[12px] border border-line bg-surface p-1 shadow-panel"
        >
          <DropdownMenu.Item onSelect={onEdit} className={itemClass}>
            <Pencil aria-hidden="true" className="h-3.5 w-3.5" />
            Edit
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={onDelete}
            className={`${itemClass} text-alert-text data-[highlighted]:bg-alert/10`}
          >
            <Trash2 aria-hidden="true" className="h-3.5 w-3.5" />
            Delete
          </DropdownMenu.Item>
          <DropdownMenu.Separator className="my-1 h-px bg-line" />
          <DropdownMenu.Item
            onSelect={onMoveUp}
            disabled={index <= 0}
            className={itemClass}
          >
            <ArrowUp aria-hidden="true" className="h-3.5 w-3.5" />
            Move up
          </DropdownMenu.Item>
          <DropdownMenu.Item
            onSelect={onMoveDown}
            disabled={index >= count - 1}
            className={itemClass}
          >
            <ArrowDown aria-hidden="true" className="h-3.5 w-3.5" />
            Move down
          </DropdownMenu.Item>
          <DropdownMenu.Sub>
            <DropdownMenu.SubTrigger className={`${itemClass} justify-between`}>
              <span className="flex items-center gap-2">
                <MoveRight aria-hidden="true" className="h-3.5 w-3.5" />
                Move to stage
              </span>
              <ChevronRight aria-hidden="true" className="h-3.5 w-3.5" />
            </DropdownMenu.SubTrigger>
            <DropdownMenu.Portal>
              <DropdownMenu.SubContent
                sideOffset={6}
                className="z-50 min-w-[160px] rounded-[12px] border border-line bg-surface p-1 shadow-panel"
              >
                {STAGES.filter((stage) => stage.key !== deal.stage).map((stage) => (
                  <DropdownMenu.Item
                    key={stage.key}
                    onSelect={() => onMoveToStage(stage.key)}
                    className={itemClass}
                  >
                    {stageLabel(stage.key)}
                  </DropdownMenu.Item>
                ))}
              </DropdownMenu.SubContent>
            </DropdownMenu.Portal>
          </DropdownMenu.Sub>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
