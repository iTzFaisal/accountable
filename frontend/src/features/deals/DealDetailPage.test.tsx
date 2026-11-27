import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { activity, contact, deal, dealDetail, list, meta, organization } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

function routes(overrides: Record<string, () => Response> = {}) {
  return {
    "GET /meta": () => jsonResponse(meta),
    "GET /deals/1": () => jsonResponse(dealDetail()),
    "GET /deals": () => jsonResponse(list([deal()])),
    "GET /organizations": () => jsonResponse(list([organization()])),
    "GET /contacts": () => jsonResponse(list([contact()])),
    "GET /deals/1/deletion": () => jsonResponse({ deal: deal(), activities: 1 }),
    "DELETE /deals/1": () => jsonResponse(null, 204),
    ...overrides,
  };
}

describe("DealDetailPage", () => {
  it("shows the deal, its timeline and expected revenue", async () => {
    mockApi(routes());
    renderAt("/deals/1");

    expect(await screen.findByRole("heading", { name: "Website redesign" })).toBeInTheDocument();
    expect(screen.getAllByText("Proposal")[0]).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Alex Doe" })).toBeInTheDocument();
    expect(screen.getByText("$24,000")).toBeInTheDocument();
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    expect(screen.getByText("$12,000")).toBeInTheDocument();
    expect(screen.getByText("Called about the proposal.")).toBeInTheDocument();
    expect(screen.getByText("Moved from Qualified to Proposal")).toBeInTheDocument();
  });

  it("ends the details with who added the deal", async () => {
    mockApi(
      routes({
        "GET /deals/1": () =>
          jsonResponse(dealDetail({ added_by: { id: "sample-data", name: "Sample data" } })),
      }),
    );
    renderAt("/deals/1");

    const term = await screen.findByText("Added by");
    expect(term.nextElementSibling).toHaveTextContent("Sample data");
    expect(screen.getByText("Added by Priya Shah")).toBeInTheDocument();
  });

  it("marks a late deal and handles missing links", async () => {
    mockApi(
      routes({
        "GET /deals/1": () =>
          jsonResponse(
            dealDetail({
              is_late: true,
              close_date: "2026-11-10",
              organization: null,
              main_contact: null,
              timeline: [],
            }),
          ),
      }),
    );
    renderAt("/deals/1");
    expect(await screen.findByText("No main contact")).toBeInTheDocument();
    expect(screen.getByText("Nothing has happened yet.")).toBeInTheDocument();
    expect(screen.getAllByText(/late/)[0]).toBeInTheDocument();
    expect(screen.getByText("—")).toBeInTheDocument();
  });

  it("edits the deal", async () => {
    mockApi(routes({ "PATCH /deals/1": () => jsonResponse(deal({ name: "Website redesign 2" })) }));
    const user = userEvent.setup();
    renderAt("/deals/1");
    await screen.findByRole("heading", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Website redesign");
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), "Website redesign 2");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Deal updated.")).toBeInTheDocument();
  });

  it("logs and edits an activity", async () => {
    const fetchMock = mockApi(
      routes({
        "POST /deals/1/activities": () => jsonResponse(activity({ id: 9 }), 201),
        "PATCH /activities/1": () => jsonResponse(activity({ description: "Edited call" })),
      }),
    );
    const user = userEvent.setup();
    renderAt("/deals/1");
    await screen.findByRole("heading", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: /Log activity/ }));
    const dialog = await screen.findByRole("dialog", { name: "Log activity" });
    await user.click(within(dialog).getByRole("radio", { name: "Email" }));
    await user.type(within(dialog).getByLabelText(/^Description/), "Sent a quote");
    await user.click(within(dialog).getByRole("button", { name: "Log activity" }));
    expect(await screen.findByText("Activity logged.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals/1/activities",
      expect.objectContaining({ method: "POST", body: expect.stringContaining('"type":"email"') }),
    );

    await user.click(screen.getByRole("button", { name: "Activity actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Edit/ }));
    const editDialog = await screen.findByRole("dialog", { name: "Edit activity" });
    await user.clear(within(editDialog).getByLabelText(/^Description/));
    await user.type(within(editDialog).getByLabelText(/^Description/), "Edited call");
    await user.click(within(editDialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Activity updated.")).toBeInTheDocument();
  });

  it("deletes the deal and returns to the list", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/deals/1");
    await screen.findByRole("heading", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    const dialog = await screen.findByRole("dialog", { name: "Delete deal?" });
    expect(await within(dialog).findByText(/1 activity/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    expect(await screen.findByRole("heading", { name: "Deals" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows an error and retries", async () => {
    let failure = true;
    mockApi(
      routes({
        "GET /deals/1": () => {
          if (failure) return jsonResponse({ detail: "Down" }, 500);
          return jsonResponse(dealDetail());
        },
      }),
    );
    const user = userEvent.setup();
    renderAt("/deals/1");
    expect(await screen.findByText("Couldn't load this deal.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByRole("heading", { name: "Website redesign" })).toBeInTheDocument();
  });
});
