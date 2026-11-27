import { render, screen } from "@testing-library/react";
import { act } from "react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { CardMenu } from "./CardMenu";
import { optimisticallyMove, usePipelineMove } from "./usePipelineMove";
import type { Deal, PipelineData } from "../../api/types";

const deal: Deal = {
  id: 1,
  name: "Website redesign",
  organization: { id: 1, name: "Northwind" },
  main_contact: null,
  stage: "proposal",
  stage_label: "Proposal",
  value_cents: 2_400_000,
  probability: 50,
  expected_revenue_cents: 1_200_000,
  close_date: "2027-01-15",
  position: 1,
  is_late: false,
  created_at: "2026-10-02T10:15:00Z",
  updated_at: "2026-11-12T16:40:00Z",
  added_by: null,
  changed_by: null,
};

function renderMenu(overrides: Partial<Parameters<typeof CardMenu>[0]> = {}) {
  const handlers = {
    onEdit: vi.fn(),
    onDelete: vi.fn(),
    onMoveUp: vi.fn(),
    onMoveDown: vi.fn(),
    onMoveToStage: vi.fn(),
  };
  render(<CardMenu deal={deal} index={1} count={3} {...handlers} {...overrides} />);
  return handlers;
}

describe("CardMenu", () => {
  it("calls edit, delete, move up and move down", async () => {
    const handlers = renderMenu();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
    expect(handlers.onEdit).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    expect(handlers.onDelete).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move up" }));
    expect(handlers.onMoveUp).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move down" }));
    expect(handlers.onMoveDown).toHaveBeenCalledTimes(1);
  });

  it("moves to another stage from the submenu", async () => {
    const handlers = renderMenu();
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move to stage" }));
    const qualified = await screen.findByRole("menuitem", { name: "Qualified" });
    act(() => qualified.focus());
    await user.keyboard("{Enter}");
    expect(handlers.onMoveToStage).toHaveBeenCalledWith("qualified");
  });

  it("disables move up at the top and move down at the bottom", async () => {
    const user = userEvent.setup();
    const { unmount } = render(
      <CardMenu
        deal={deal}
        index={0}
        count={3}
        onEdit={() => {}}
        onDelete={() => {}}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onMoveToStage={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    expect(await screen.findByRole("menuitem", { name: "Move up" })).toHaveAttribute(
      "data-disabled",
    );
    unmount();

    render(
      <CardMenu
        deal={deal}
        index={2}
        count={3}
        onEdit={() => {}}
        onDelete={() => {}}
        onMoveUp={() => {}}
        onMoveDown={() => {}}
        onMoveToStage={() => {}}
      />,
    );
    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    expect(await screen.findByRole("menuitem", { name: "Move down" })).toHaveAttribute(
      "data-disabled",
    );
  });
});

function board(): PipelineData {
  return {
    today: "2026-11-18",
    totals: {
      open_value_cents: 3_000_000,
      open_expected_cents: 1_100_000,
      open_deals: 2,
    },
    columns: [
      {
        stage: "new",
        label: "New",
        is_open: true,
        deal_count: 1,
        value_cents: 1_000_000,
        expected_cents: 100_000,
        deals: [
          {
            ...deal,
            id: 2,
            name: "Fleet upgrade",
            stage: "new",
            stage_label: "New",
            value_cents: 1_000_000,
            probability: 10,
            expected_revenue_cents: 100_000,
            close_date: "2026-12-01",
            position: 1,
          },
        ],
      },
      {
        stage: "qualified",
        label: "Qualified",
        is_open: true,
        deal_count: 0,
        value_cents: 0,
        expected_cents: 0,
        deals: [],
      },
      {
        stage: "proposal",
        label: "Proposal",
        is_open: true,
        deal_count: 1,
        value_cents: 2_000_000,
        expected_cents: 1_000_000,
        deals: [
          {
            ...deal,
            id: 1,
            value_cents: 2_000_000,
            probability: 50,
            expected_revenue_cents: 1_000_000,
            position: 1,
          },
        ],
      },
      {
        stage: "negotiation",
        label: "Negotiation",
        is_open: true,
        deal_count: 0,
        value_cents: 0,
        expected_cents: 0,
        deals: [],
      },
      {
        stage: "won",
        label: "Won",
        is_open: false,
        deal_count: 0,
        value_cents: 0,
        expected_cents: 0,
        deals: [],
      },
      {
        stage: "lost",
        label: "Lost",
        is_open: false,
        deal_count: 0,
        value_cents: 0,
        expected_cents: 0,
        deals: [],
      },
    ],
  };
}

describe("optimisticallyMove", () => {
  it("moves a card to another column and follows the stage probability", () => {
    const moved = optimisticallyMove(board(), 1, "negotiation", 0);
    const source = moved.columns.find((column) => column.stage === "proposal")!;
    const target = moved.columns.find((column) => column.stage === "negotiation")!;
    expect(source.deal_count).toBe(0);
    expect(target.deals[0].id).toBe(1);
    expect(target.deals[0].probability).toBe(75);
    expect(target.deals[0].expected_revenue_cents).toBe(1_500_000);
    expect(moved.totals.open_expected_cents).toBe(1_600_000);
  });

  it("moves a card into Won and stamps today", () => {
    const moved = optimisticallyMove(board(), 1, "won", 0);
    const won = moved.columns.find((column) => column.stage === "won")!;
    expect(won.deals[0].close_date).toBe("2026-11-18");
    expect(won.deals[0].probability).toBe(100);
    expect(moved.totals.open_deals).toBe(1);
    expect(moved.totals.open_value_cents).toBe(1_000_000);
  });

  it("reorders inside a column", () => {
    const moved = optimisticallyMove(board(), 1, "proposal", 0);
    expect(moved.columns[2].deals.map((entry) => entry.position)).toEqual([1]);
  });
});

describe("usePipelineMove", () => {
  it("restores the previous board when the move request fails", async () => {
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const { renderHook, waitFor } = await import("@testing-library/react");
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    const original = board();
    queryClient.setQueryData(["pipeline"], original);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 500,
        json: async () => ({ detail: "boom" }),
      } as Response),
    );

    const wrapper = ({ children }: { children: React.ReactNode }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    const { result } = renderHook(() => usePipelineMove(), { wrapper });

    act(() => {
      result.current.mutate({ dealId: 1, stage: "qualified", position: 0 });
    });
    await waitFor(() => expect(result.current.isError).toBe(true));
    await waitFor(() => expect(queryClient.getQueryData(["pipeline"])).toEqual(original));
    vi.unstubAllGlobals();
  });
});
