import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dashboard } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("DashboardPage", () => {
  it("shows the figures, charts, follow-ups and recent activity", async () => {
    mockApi({
      "GET /dashboard": () => jsonResponse(dashboard()),
    });
    renderAt("/");

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Revenue won this month")).toBeInTheDocument();
    expect(screen.getByText("$12,500")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Deals won" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Revenue won" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Pipeline by stage" })).toBeInTheDocument();
    expect(screen.getByText("Call the buyer back.")).toBeInTheDocument();
    expect(screen.getByText("Send the revised quote.")).toBeInTheDocument();
    expect(screen.getByText("Note added to")).toBeInTheDocument();
    expect(screen.getByText("moved from Qualified to Proposal")).toBeInTheDocument();
  });

  it("shows who added each recent activity, and nothing on stage changes", async () => {
    mockApi({
      "GET /dashboard": () => jsonResponse(dashboard()),
    });
    renderAt("/");

    const recent = await screen.findByRole("list", { name: "Recent activity" });
    const [activityRow, stageRow] = within(recent).getAllByRole("listitem");
    expect(within(activityRow).getByText("Added by Priya Shah")).toBeInTheDocument();
    expect(within(stageRow).queryByText(/Added by/)).not.toBeInTheDocument();
  });

  it("marks a follow-up done without a reload", async () => {
    const user = userEvent.setup();
    const fetchMock = mockApi({
      "GET /dashboard": () => jsonResponse(dashboard()),
      "PATCH /activities/11": () => jsonResponse({ id: 11, follow_up_done: true }),
    });
    renderAt("/");
    await screen.findByText("Call the buyer back.");

    await user.click(screen.getByRole("checkbox", { name: /Mark done: Call the buyer back/ }));
    expect(await screen.findByText("Follow-up marked done.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/activities/11",
      expect.objectContaining({ method: "PATCH", body: '{"follow_up_done":true}' }),
    );
  });

  it("renders the empty states when there is nothing to show", async () => {
    const months = [
      {
        month: "2026-11",
        label: "Nov",
        deals_won: 0,
        revenue_cents: 0,
      },
    ];
    mockApi({
      "GET /dashboard": () =>
        jsonResponse(
          dashboard({
            months,
            funnel: [],
            follow_ups: { overdue: [], upcoming: [] },
            recent: [],
            kpis: {
              revenue_won_this_month_cents: 0,
              deals_won_this_month: 0,
              open_pipeline_cents: 0,
              expected_revenue_cents: 0,
            },
          }),
        ),
    });
    renderAt("/");
    expect(await screen.findByText("No deals won yet.")).toBeInTheDocument();
    expect(screen.getByText("No revenue won yet.")).toBeInTheDocument();
    expect(screen.getByText("No open deals yet.")).toBeInTheDocument();
    expect(screen.getByText("No follow-ups due.")).toBeInTheDocument();
    expect(screen.getByText("Nothing has happened yet.")).toBeInTheDocument();
    expect(screen.getByText("0% of open value")).toBeInTheDocument();
  });

  it("shows an error panel and retries", async () => {
    let attempts = 0;
    mockApi({
      "GET /dashboard": () => {
        attempts += 1;
        return attempts === 1 ? jsonResponse({ detail: "Down" }, 500) : jsonResponse(dashboard());
      },
    });
    const user = userEvent.setup();
    renderAt("/");
    expect(await screen.findByText("Couldn't load the dashboard.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    await waitFor(() => expect(screen.getByText("Revenue won this month")).toBeInTheDocument());
  });
});
