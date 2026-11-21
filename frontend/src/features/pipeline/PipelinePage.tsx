import { useState } from "react";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  closestCorners,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import type { Deal, PipelineData, StageKey } from "../../api/types";
import {
  apiRequest,
  errorMessage,
  isNotFound,
  invalidateEverything,
} from "../../api/client";
import { queryKeys } from "../../api/queryKeys";
import { stageLabel } from "../../lib/stages";
import { dealDeleteMessage } from "../../lib/deleteMessages";
import { BoardBanner } from "./BoardBanner";
import { PipelineColumn, type CardActions } from "./PipelineColumn";
import { DealCardView } from "./DealCard";
import { usePipelineMove } from "./usePipelineMove";
import { DealFormDialog } from "../deals/DealFormDialog";
import { ConfirmDialog } from "../../components/ui/ConfirmDialog";
import { ErrorPanel } from "../../components/ui/ErrorPanel";
import { Skeleton } from "../../components/ui/Panel";

type DragData =
  | { type: "card"; stage: StageKey; index: number; dealId: number }
  | { type: "column"; stage: StageKey };

export function PipelinePage() {
  const queryClient = useQueryClient();
  const pipeline = useQuery({
    queryKey: queryKeys.pipeline,
    queryFn: () => apiRequest<PipelineData>("/pipeline"),
  });
  const move = usePipelineMove();
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
  );

  const [activeDeal, setActiveDeal] = useState<Deal | null>(null);
  const [indicator, setIndicator] = useState<{ stage: StageKey; index: number } | null>(
    null,
  );
  const [announcement, setAnnouncement] = useState("");
  const [addStage, setAddStage] = useState<StageKey | null>(null);
  const [editingDeal, setEditingDeal] = useState<Deal | null>(null);
  const [deletingDeal, setDeletingDeal] = useState<Deal | null>(null);
  const [busy, setBusy] = useState(false);

  const data = pipeline.data;

  const preview = useQuery({
    queryKey: queryKeys.dealDeletion(deletingDeal?.id ?? 0),
    queryFn: () =>
      apiRequest<Parameters<typeof dealDeleteMessage>[0]>(
        `/deals/${deletingDeal?.id}/deletion`,
      ),
    enabled: Boolean(deletingDeal),
  });

  const findDeal = (dealId: number) =>
    data?.columns
      .flatMap((column) => column.deals)
      .find((deal) => deal.id === dealId) ?? null;

  const columnFor = (stage: StageKey) =>
    data?.columns.find((column) => column.stage === stage);

  const performMove = async (deal: Deal, stage: StageKey, position: number) => {
    try {
      const moved = await move.mutateAsync({ dealId: deal.id, stage, position });
      if (moved.promoted_contact) {
        toast.success(`${moved.promoted_contact.name} is now a customer.`);
      }
      const current = queryClient.getQueryData<PipelineData>(["pipeline"]);
      const target = current?.columns.find((column) => column.stage === stage);
      setAnnouncement(
        `${deal.name} moved to ${stageLabel(stage)}, position ${moved.position} of ${
          target?.deal_count ?? moved.position
        }.`,
      );
    } catch {
      // The hook restores the cached board and shows the error toast.
    }
  };

  const startDrag = (event: DragStartEvent) => {
    const id = String(event.active.id);
    if (!id.startsWith("deal-")) return;
    setActiveDeal(findDeal(Number(id.slice(5))));
  };

  const overDrag = (event: DragOverEvent) => {
    const overData = event.over?.data.current as DragData | undefined;
    if (!overData || !data) {
      setIndicator(null);
      return;
    }
    if (overData.type === "card") {
      setIndicator({ stage: overData.stage, index: overData.index });
    } else {
      setIndicator({
        stage: overData.stage,
        index: columnFor(overData.stage)?.deals.length ?? 0,
      });
    }
  };

  const endDrag = (event: DragEndEvent) => {
    setActiveDeal(null);
    setIndicator(null);
    if (!data || !event.over) return;
    const id = String(event.active.id);
    if (!id.startsWith("deal-")) return;
    const deal = findDeal(Number(id.slice(5)));
    if (!deal) return;
    const overData = event.over.data.current as DragData | undefined;
    if (!overData) return;

    let targetStage: StageKey;
    let position: number;
    if (overData.type === "card") {
      if (overData.dealId === deal.id) return;
      targetStage = overData.stage;
      position = overData.index;
    } else {
      targetStage = overData.stage;
      const target = columnFor(targetStage);
      const length = target?.deals.length ?? 0;
      position = targetStage === deal.stage ? Math.max(0, length - 1) : length;
    }

    const source = columnFor(deal.stage);
    const currentIndex = source?.deals.findIndex((entry) => entry.id === deal.id) ?? -1;
    if (targetStage === deal.stage && position === currentIndex) return;
    void performMove(deal, targetStage, position);
  };

  const removeDeal = async () => {
    if (!deletingDeal) return;
    setBusy(true);
    try {
      await apiRequest(`/deals/${deletingDeal.id}`, { method: "DELETE" });
      toast.success("Deal deleted.");
      invalidateEverything(queryClient);
      setDeletingDeal(null);
    } catch (error) {
      if (isNotFound(error)) {
        toast.error("This record no longer exists.");
        invalidateEverything(queryClient);
        setDeletingDeal(null);
        return;
      }
      toast.error(errorMessage(error, "Couldn't delete the deal."));
      invalidateEverything(queryClient);
    } finally {
      setBusy(false);
    }
  };

  if (pipeline.isPending) {
    return (
      <div>
        <Skeleton className="mb-5 h-[220px] w-full rounded-[20px] bg-sidebar/20" />
        <div className="flex gap-4 overflow-hidden">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-[420px] w-[300px] shrink-0 rounded-[18px]" />
          ))}
        </div>
      </div>
    );
  }

  if (pipeline.isError || !data) {
    return (
      <div className="panel">
        <ErrorPanel message="Couldn't load the pipeline." onRetry={() => pipeline.refetch()} />
      </div>
    );
  }

  const actions: CardActions = {
    onEdit: (deal) => setEditingDeal(deal),
    onDelete: (deal) => setDeletingDeal(deal),
    onMoveUp: (deal, index) => {
      if (index <= 0) return;
      void performMove(deal, deal.stage, index - 1);
    },
    onMoveDown: (deal, index) => {
      const column = columnFor(deal.stage);
      if (!column || index >= column.deals.length - 1) return;
      void performMove(deal, deal.stage, index + 1);
    },
    onMoveToStage: (deal, stage) => {
      const target = columnFor(stage);
      void performMove(deal, stage, target?.deals.length ?? 0);
    },
  };

  return (
    <div>
      <BoardBanner data={data} onNew={() => setAddStage("new")} />
      <p
        role="status"
        aria-live="polite"
        data-testid="pipeline-announcer"
        className="sr-only"
      >
        {announcement}
      </p>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCorners}
        onDragStart={startDrag}
        onDragOver={overDrag}
        onDragEnd={endDrag}
        onDragCancel={() => {
          setActiveDeal(null);
          setIndicator(null);
        }}
      >
        <div className="flex items-start gap-4 overflow-x-auto pb-3" data-testid="pipeline-board">
          {data.columns.map((column) => (
            <PipelineColumn
              key={column.stage}
              column={column}
              today={data.today}
              actions={actions}
              indicatorIndex={indicator?.stage === column.stage ? indicator.index : null}
              onAdd={() => setAddStage(column.stage)}
            />
          ))}
        </div>
        <DragOverlay>
          {activeDeal ? (
            <div className="w-[280px]">
              <DealCardView deal={activeDeal} today={data.today} overlay />
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      <DealFormDialog
        open={addStage !== null}
        onOpenChange={(open) => {
          if (!open) setAddStage(null);
        }}
        defaultStage={addStage ?? "new"}
      />
      <DealFormDialog
        open={Boolean(editingDeal)}
        onOpenChange={(open) => {
          if (!open) setEditingDeal(null);
        }}
        deal={editingDeal}
      />
      <ConfirmDialog
        open={Boolean(deletingDeal)}
        onOpenChange={(open) => {
          if (!open) setDeletingDeal(null);
        }}
        title="Delete deal?"
        message={preview.data ? dealDeleteMessage(preview.data) : undefined}
        loading={preview.isPending}
        error={
          preview.isError
            ? errorMessage(preview.error, "Couldn't load the deletion preview.")
            : null
        }
        busy={busy}
        confirmLabel="Delete deal"
        onConfirm={removeDeal}
      />
    </div>
  );
}
