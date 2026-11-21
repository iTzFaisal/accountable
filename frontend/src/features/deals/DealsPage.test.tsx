import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, deal, list, meta, organization } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

const lateDeal = deal({
  id: 2,
  name: "Late renewal",
  main_contact: null,
  is_late: true,
  close_date: "2026-11-10",
  stage: "qualified",
  stage_label: "Qualified",
});

describe("DealsPage", () => {
  it("lists deals, marks late rows and searches", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /deals": () => jsonResponse(list([deal(), lateDeal])),
    });
    const user = userEvent.setup();
    renderAt("/deals");

    expect(await screen.findByRole("link", { name: "Website redesign" })).toBeInTheDocument();
    expect(screen.getByText("Alex Doe")).toBeInTheDocument();
    expect(screen.getAllByText("50%").length).toBeGreaterThan(0);
    expect(screen.getAllByText("$24,000").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/late/)[0]).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search"), "renewal");
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("q=renewal"),
        expect.anything(),
      ),
    );
  });

  it("creates a deal with a chosen stage", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /deals": () => jsonResponse(list([deal()])),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "GET /contacts": () => jsonResponse(list([contact()])),
      "POST /deals": () => jsonResponse(deal({ id: 4, name: "New deal" }), 201),
    });
    const user = userEvent.setup();
    renderAt("/deals");
    await screen.findByRole("link", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: /New deal/ }));
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText(/^Stage/)).toHaveValue("new");
    await screen.findByRole("option", { name: "Acme" });
    await user.type(within(dialog).getByLabelText(/^Name/), "New deal");
    await user.selectOptions(within(dialog).getByLabelText(/^Organization/), "1");
    await user.selectOptions(within(dialog).getByLabelText("Main contact"), "1");
    await user.selectOptions(within(dialog).getByLabelText(/^Stage/), "proposal");
    expect(within(dialog).getByLabelText(/^Probability/)).toHaveValue(50);
    await user.type(within(dialog).getByLabelText(/^Value/), "12000");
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

  it("edits a deal", async () => {
    mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /deals": () => jsonResponse(list([deal()])),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "GET /contacts": () => jsonResponse(list([contact()])),
      "PATCH /deals/1": () => jsonResponse(deal({ name: "Website redesign 2" })),
    });
    const user = userEvent.setup();
    renderAt("/deals");
    await screen.findByRole("link", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: "Edit Website redesign" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Website redesign");
    expect(within(dialog).getByLabelText(/^Value/)).toHaveValue("24000");
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), "Website redesign 2");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Deal updated.")).toBeInTheDocument();
  });

  it("previews and deletes a deal", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /deals": () => jsonResponse(list([deal()])),
      "GET /deals/1/deletion": () => jsonResponse({ deal: deal(), activities: 2 }),
      "DELETE /deals/1": () => jsonResponse(null, 204),
    });
    const user = userEvent.setup();
    renderAt("/deals");
    await screen.findByRole("link", { name: "Website redesign" });

    await user.click(screen.getByRole("button", { name: "Delete Website redesign" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete deal?" });
    expect(await within(dialog).findByText(/2 activities/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));

    expect(await screen.findByText("Deal deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows empty and error states", async () => {
    let failure = true;
    mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /deals": () => {
        if (failure) return jsonResponse({ detail: "Down" }, 500);
        return jsonResponse(list([]));
      },
    });
    const user = userEvent.setup();
    renderAt("/deals");
    expect(await screen.findByText("Couldn't load deals.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByText("No deals yet.")).toBeInTheDocument();
  });
});
