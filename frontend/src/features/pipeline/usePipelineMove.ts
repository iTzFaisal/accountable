import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";
import { toast } from "sonner";
import { apiRequest } from "../../api/client";
import type { Deal, PipelineData } from "../../api/types";
import { defaultProbability, isOpenStage, stageLabel } from "../../lib/stages";
import { expectedRevenue } from "../../lib/money";
import { lateDays } from "../../lib/dates";

export interface MoveVariables {
  dealId: number;
  stage: PipelineData["columns"][number]["stage"];
  position: number;
}

function renumber(columns: PipelineData["columns"]) {
  for (const column of columns) {
    column.deal_count = column.deals.length;
    column.value_cents = column.deals.reduce(
      (total, deal) => total + deal.value_cents,
      0,
    );
    column.expected_cents = column.deals.reduce(
      (total, deal) => total + deal.expected_revenue_cents,
      0,
    );
    column.deals.forEach((deal, index) => {
      deal.position = index + 1;
    });
  }
}

export function optimisticallyMove(
  pipeline: PipelineData,
  dealId: number,
  targetStage: MoveVariables["stage"],
  position: number,
): PipelineData {
  const columns = pipeline.columns.map((column) => ({
    ...column,
    deals: [...column.deals],
  }));
  let moving: Deal | undefined;
  let sourceStage = targetStage;
  for (const column of columns) {
    const index = column.deals.findIndex((deal) => deal.id === dealId);
    if (index >= 0) {
      moving = column.deals[index];
      sourceStage = column.stage;
      column.deals.splice(index, 1);
      break;
    }
  }
  if (!moving) return pipeline;

  if (sourceStage !== targetStage) {
    const probability = defaultProbability(targetStage);
    const open = isOpenStage(targetStage);
    moving = {
      ...moving,
      stage: targetStage,
      stage_label: stageLabel(targetStage),
      probability,
      expected_revenue_cents: expectedRevenue(moving.value_cents, probability),
      close_date: open ? moving.close_date : pipeline.today,
      is_late: open && lateDays(moving.close_date, pipeline.today) > 0,
    };
  }

  const target = columns.find((column) => column.stage === targetStage);
  if (!target) return pipeline;
  const index = Math.max(0, Math.min(position, target.deals.length));
  target.deals.splice(index, 0, moving);
  renumber(columns);

  const totals = columns
    .filter((column) => column.is_open)
    .reduce(
      (accumulator, column) => ({
        open_value_cents:
          accumulator.open_value_cents + column.value_cents,
        open_expected_cents:
          accumulator.open_expected_cents + column.expected_cents,
        open_deals: accumulator.open_deals + column.deal_count,
      }),
      { open_value_cents: 0, open_expected_cents: 0, open_deals: 0 },
    );

  return { ...pipeline, columns, totals };
}

interface SnapshotEntry {
  key: QueryKey;
  data: unknown;
}

export function usePipelineMove() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationKey: ["move-deal"],
    mutationFn: (variables: MoveVariables) =>
      apiRequest<Deal>(`/deals/${variables.dealId}/move`, {
        method: "PATCH",
        body: { stage: variables.stage, position: variables.position },
      }),
    onMutate: async (variables) => {
      await queryClient.cancelQueries({ queryKey: ["pipeline"] });
      await queryClient.cancelQueries({ queryKey: ["deals"] });
      const snapshot: SnapshotEntry[] = [
        ...queryClient.getQueriesData({ queryKey: ["pipeline"] }),
        ...queryClient.getQueriesData({ queryKey: ["deals"] }),
      ].map(([key, data]) => ({ key, data }));

      queryClient.setQueryData<PipelineData>(["pipeline"], (current) =>
        current
          ? optimisticallyMove(
              current,
              variables.dealId,
              variables.stage,
              variables.position,
            )
          : current,
      );
      return { snapshot };
    },
    onError: (_error, _variables, context) => {
      for (const entry of context?.snapshot ?? []) {
        queryClient.setQueryData(entry.key, entry.data);
      }
      toast.error("Couldn't move the deal. Try again.");
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["pipeline"] });
      void queryClient.invalidateQueries({ queryKey: ["deals"] });
      void queryClient.invalidateQueries({ queryKey: ["dashboard"] });
    },
  });
}
