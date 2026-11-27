import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, deal, list, meta, organization, organizationDetail } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

function routes(overrides: Record<string, () => Response> = {}) {
  return {
    "GET /meta": () => jsonResponse(meta),
    "GET /organizations/1": () => jsonResponse(organizationDetail()),
    "GET /organizations": () => jsonResponse(list([organization()])),
    "GET /organizations/1/deletion": () =>
      jsonResponse({
        organization: { id: 1, name: "Acme" },
        contacts: 1,
        deals: 1,
        activities: 2,
        unlinked_deals: [],
      }),
    "DELETE /organizations/1": () => jsonResponse(null, 204),
    "GET /organizations/all": () => jsonResponse(list([organization()])),
    ...overrides,
  };
}

describe("OrganizationDetailPage", () => {
  it("shows the fields, contacts, deals and notes", async () => {
    mockApi(routes());
    renderAt("/organizations/1");

    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "acme.example" })).toHaveAttribute(
      "href",
      "https://acme.example",
    );
    expect(screen.getByText("Manufacturing")).toBeInTheDocument();
    expect(screen.getByText("A steady account.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Alex Doe" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Website redesign" })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Organizations" }).length).toBeGreaterThan(0);
  });

  it("ends the details with who added the organization", async () => {
    mockApi(
      routes({
        "GET /organizations/1": () =>
          jsonResponse(organizationDetail({ added_by: { id: "ana", name: "Ana Rivers" } })),
      }),
    );
    renderAt("/organizations/1");

    const term = await screen.findByText("Added by");
    expect(term.nextElementSibling).toHaveTextContent("Ana Rivers");
  });

  it("says Before sign-in for an organization with no person", async () => {
    mockApi(
      routes({
        "GET /organizations/1": () => jsonResponse(organizationDetail({ added_by: null })),
      }),
    );
    renderAt("/organizations/1");

    const term = await screen.findByText("Added by");
    expect(term.nextElementSibling).toHaveTextContent("Before sign-in");
  });

  it("shows empty contact and deal lists", async () => {
    mockApi(
      routes({
        "GET /organizations/1": () =>
          jsonResponse(organizationDetail({ contacts: [], deals: [], website: null, notes: null })),
      }),
    );
    renderAt("/organizations/1");
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("edits the organization", async () => {
    mockApi(
      routes({ "PATCH /organizations/1": () => jsonResponse(organization({ name: "Acme Ltd" })) }),
    );
    const user = userEvent.setup();
    renderAt("/organizations/1");
    await screen.findByRole("heading", { name: "Acme" });

    await user.click(screen.getByRole("button", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Acme");
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), "Acme Ltd");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Organization updated.")).toBeInTheDocument();
  });

  it("adds a contact with the organization preselected", async () => {
    const fetchMock = mockApi(
      routes({
        "GET /contacts": () => jsonResponse(list([contact()])),
        "POST /contacts": () => jsonResponse(contact({ id: 5, name: "New Person" }), 201),
      }),
    );
    const user = userEvent.setup();
    renderAt("/organizations/1");
    await screen.findByRole("heading", { name: "Acme" });

    await user.click(screen.getAllByRole("button", { name: /Add contact/ })[0]);
    const dialog = await screen.findByRole("dialog", { name: "New contact" });
    expect(within(dialog).getByLabelText(/^Organization/)).toHaveValue("1");
    await user.type(within(dialog).getByLabelText(/^Name/), "New Person");
    await user.click(within(dialog).getByRole("button", { name: "Create contact" }));
    expect(await screen.findByText("Contact created.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"organization_id":1'),
      }),
    );
  });

  it("adds a deal with the organization preselected", async () => {
    const fetchMock = mockApi(
      routes({
        "GET /organizations/all": () => jsonResponse(list([organization()])),
        "GET /contacts": () => jsonResponse(list([contact()])),
        "POST /deals": () => jsonResponse(deal({ id: 6, name: "New deal" }), 201),
      }),
    );
    const user = userEvent.setup();
    renderAt("/organizations/1");
    await screen.findByRole("heading", { name: "Acme" });

    await user.click(screen.getAllByRole("button", { name: /Add deal/ })[0]);
    const dialog = await screen.findByRole("dialog", { name: "New deal" });
    expect(within(dialog).getByLabelText(/^Organization/)).toHaveValue("1");
    await user.type(within(dialog).getByLabelText(/^Name/), "New deal");
    await user.type(within(dialog).getByLabelText(/^Value/), "1000");
    await user.click(within(dialog).getByRole("button", { name: "Create deal" }));
    expect(await screen.findByText("Deal created.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/deals",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"organization_id":1'),
      }),
    );
  });

  it("deletes the organization and returns to the list", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/organizations/1");
    await screen.findByRole("heading", { name: "Acme" });

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    const dialog = await screen.findByRole("dialog", { name: "Delete organization?" });
    expect(await within(dialog).findByText(/2 activities/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));
    expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/organizations/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows an error and retries", async () => {
    let failure = true;
    mockApi(
      routes({
        "GET /organizations/1": () => {
          if (failure) return jsonResponse({ detail: "Down" }, 500);
          return jsonResponse(organizationDetail());
        },
      }),
    );
    const user = userEvent.setup();
    renderAt("/organizations/1");
    expect(await screen.findByText("Couldn't load this organization.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByRole("heading", { name: "Acme" })).toBeInTheDocument();
  });
});
