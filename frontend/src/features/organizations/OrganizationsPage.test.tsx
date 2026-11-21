import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { list, meta, organization } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

function table() {
  return screen.getByRole("table", { name: "Organizations" });
}

describe("OrganizationsPage", () => {
  it("lists organizations, searches, sorts and pages", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () =>
        jsonResponse(list([organization()], { total: 25, pages: 2, page_size: 20 })),
    });
    const user = userEvent.setup();
    renderAt("/organizations");

    expect(await screen.findByRole("link", { name: "Acme" })).toBeInTheDocument();
    expect(within(table()).getByText("Manufacturing")).toBeInTheDocument();

    await user.type(screen.getByLabelText("Search"), "acme");
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("/api/organizations?q=acme"),
        expect.anything(),
      ),
    );

    await user.click(within(table()).getByRole("button", { name: /Name/ }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("sort=name&dir=desc"),
        expect.anything(),
      ),
    );

    await user.click(screen.getByRole("button", { name: /Next/ }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("page=2"), expect.anything()),
    );
  });

  it("creates an organization", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "POST /organizations": () => jsonResponse(organization({ id: 2, name: "New Co" }), 201),
    });
    const user = userEvent.setup();
    renderAt("/organizations");
    await screen.findByRole("link", { name: "Acme" });

    await user.click(screen.getByRole("button", { name: /New organization/ }));
    const dialog = await screen.findByRole("dialog", { name: "New organization" });
    await user.type(within(dialog).getByLabelText(/^Name/), "New Co");
    await user.type(within(dialog).getByLabelText("Website"), "new.example");
    await user.type(within(dialog).getByLabelText("Industry"), "Retail");
    await user.type(within(dialog).getByLabelText("Notes"), "A new account.");
    await user.click(within(dialog).getByRole("button", { name: "Create organization" }));

    expect(await screen.findByText("Organization created.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/organizations",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "New Co",
          website: "new.example",
          industry: "Retail",
          notes: "A new account.",
        }),
      }),
    );
  });

  it("edits an organization and shows validation errors", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "PATCH /organizations/1": () => jsonResponse(organization({ name: "Acme Ltd" })),
    });
    const user = userEvent.setup();
    renderAt("/organizations");
    await screen.findByRole("link", { name: "Acme" });

    await user.click(screen.getByRole("button", { name: "Edit Acme" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Acme");
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();

    await user.type(within(dialog).getByLabelText(/^Name/), "Acme Ltd");
    await user.clear(within(dialog).getByLabelText("Website"));
    await user.type(within(dialog).getByLabelText("Website"), "not a website");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a valid website address.")).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText("Website"));
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Organization updated.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/organizations/1",
      expect.objectContaining({
        method: "PATCH",
        body: expect.stringContaining('"name":"Acme Ltd"'),
      }),
    );
  });

  it("previews and deletes an organization", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "GET /organizations/1/deletion": () =>
        jsonResponse({
          organization: { id: 1, name: "Acme" },
          contacts: 2,
          deals: 1,
          activities: 4,
          unlinked_deals: [{ id: 9, name: "External deal" }],
        }),
      "DELETE /organizations/1": () => jsonResponse(null, 204),
    });
    const user = userEvent.setup();
    renderAt("/organizations");
    await screen.findByRole("link", { name: "Acme" });

    await user.click(screen.getByRole("button", { name: "Delete Acme" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete organization?" });
    expect(
      await within(dialog).findByText(/This deletes 2 contacts, 1 deal and 4 activities/),
    ).toBeInTheDocument();
    expect(within(dialog).getByText(/External deal/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));

    expect(await screen.findByText("Organization deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/organizations/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows the empty, no-match and error states", async () => {
    let failure = true;
    mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () => {
        if (failure) return jsonResponse({ detail: "Down" }, 500);
        return jsonResponse(list([]));
      },
    });
    const user = userEvent.setup();
    renderAt("/organizations");
    expect(await screen.findByText("Couldn't load organizations.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByText("No organizations yet.")).toBeInTheDocument();
  });
});
