import { act } from "react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, deal, list, meta, organization, pipeline } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

function routes(overrides: Record<string, () => Response> = {}) {
  return {
    "GET /meta": () => jsonResponse(meta),
    "GET /pipeline": () => jsonResponse(pipeline()),
    "GET /organizations": () => jsonResponse(list([organization()])),
    "GET /contacts": () => jsonResponse(list([contact()])),
    "PATCH /deals/1/move": () => jsonResponse(deal({ stage: "new", position: 2 })),
    "GET /deals/1/deletion": () => jsonResponse({ deal: deal(), activities: 0 }),
    "DELETE /deals/1": () => jsonResponse(null, 204),
    "POST /deals": () => jsonResponse(deal({ id: 8, name: "Board deal" }), 201),
    ...overrides,
  };
}

describe("PipelinePage", () => {
  it("shows totals, columns and cards", async () => {
    mockApi(routes());
    renderAt("/pipeline");

    expect(await screen.findByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
    expect(screen.getByText("$72,000")).toBeInTheDocument();
    expect(screen.getByText("$16,800")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "New column" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Won column" })).toBeInTheDocument();
    expect(screen.getByText("Website redesign")).toBeInTheDocument();
    expect(screen.getByText("CRM rollout")).toBeInTheDocument();
    expect(screen.getByText("ERP selection")).toBeInTheDocument();
    expect(screen.getAllByText("No deals").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Closed deals")[0]).toBeInTheDocument();
  });

  it("moves a card down from the keyboard menu and announces it", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/pipeline");
    await screen.findByText("Website redesign");

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move down" }));
    await waitFor(() =>
      expect(screen.getByTestId("pipeline-announcer")).toHaveTextContent(
        "Website redesign moved to New, position 2 of 2.",
      ),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals/1/move",
      expect.objectContaining({
        method: "PATCH",
        body: JSON.stringify({ stage: "new", position: 1 }),
      }),
    );
  });

  it("moves a card to another stage", async () => {
    const fetchMock = mockApi(
      routes({
        "PATCH /deals/1/move": () =>
          jsonResponse(deal({ stage: "qualified", stage_label: "Qualified", position: 1 })),
      }),
    );
    const user = userEvent.setup();
    renderAt("/pipeline");
    await screen.findByText("Website redesign");

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move to stage" }));
    const qualified = await screen.findByRole("menuitem", { name: "Qualified" });
    act(() => qualified.focus());
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/deals/1/move",
        expect.objectContaining({
          body: expect.stringContaining('"stage":"qualified"'),
        }),
      ),
    );
  });

  it("adds a deal straight into a column", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/pipeline");
    await screen.findByText("Website redesign");

    const column = screen.getByRole("region", { name: "Proposal column" });
    await user.click(within(column).getByRole("button", { name: /Add deal/ }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue("proposal");
    await user.type(within(dialog).getByLabelText(/^Name/), "Board deal");
    await user.selectOptions(within(dialog).getByLabelText(/^Organization/), "1");
    await user.type(within(dialog).getByLabelText(/^Value/), "5000");
    await user.click(within(dialog).getByRole("button", { name: "Create deal" }));
    expect(await screen.findByText("Deal created.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"stage":"proposal"'),
      }),
    );
  });

  it("edits and deletes a card", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/pipeline");
    await screen.findByText("Website redesign");

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Edit" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Website redesign");
    await user.click(within(dialog).getByRole("button", { name: "Cancel" }));

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Delete" }));
    const confirm = await screen.findByRole("dialog", { name: "Delete deal?" });
    await user.click(within(confirm).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("restores the board and shows an error when a move fails", async () => {
    let failMove = true;
    mockApi(
      routes({
        "PATCH /deals/1/move": () => {
          if (failMove) return jsonResponse({ detail: "Nope" }, 500);
          return jsonResponse(deal());
        },
      }),
    );
    const user = userEvent.setup();
    renderAt("/pipeline");
    await screen.findByText("Website redesign");

    await user.click(screen.getByRole("button", { name: "Actions for Website redesign" }));
    await user.click(await screen.findByRole("menuitem", { name: "Move down" }));
    expect(await screen.findByText("Couldn't move the deal. Try again.")).toBeInTheDocument();
    failMove = false;
  });

  it("shows an error and retries", async () => {
    let failure = true;
    mockApi(
      routes({
        "GET /pipeline": () => {
          if (failure) return jsonResponse({ detail: "Down" }, 500);
          return jsonResponse(pipeline());
        },
      }),
    );
    const user = userEvent.setup();
    renderAt("/pipeline");
    expect(await screen.findByText("Couldn't load the pipeline.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByRole("heading", { name: "Pipeline" })).toBeInTheDocument();
  });
});
