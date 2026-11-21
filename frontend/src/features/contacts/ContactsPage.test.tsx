import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { contact, list, meta, organization } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

afterEach(() => {
  vi.unstubAllGlobals();
});

const unlinked = contact({
  id: 2,
  name: "Sam Bennett",
  organization: null,
  status: "lead",
  job_title: null,
  email: null,
  phone: null,
});

describe("ContactsPage", () => {
  it("lists contacts, filters by status and searches", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /contacts": () => jsonResponse(list([contact(), unlinked])),
    });
    const user = userEvent.setup();
    renderAt("/contacts");

    expect(await screen.findByRole("link", { name: "Alex Doe" })).toBeInTheDocument();
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.getByText("Buyer")).toBeInTheDocument();
    expect(
      within(screen.getByRole("table", { name: "Contacts" })).getByText("Qualified"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Customer" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        expect.stringContaining("status=customer"),
        expect.anything(),
      ),
    );

    await user.click(screen.getByRole("button", { name: "All" }));
    await user.type(screen.getByLabelText("Search"), "alex");
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(expect.stringContaining("q=alex"), expect.anything()),
    );
  });

  it("creates a contact without an organization", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /contacts": () => jsonResponse(list([contact()])),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "POST /contacts": () => jsonResponse(contact({ id: 3, name: "New Person" }), 201),
    });
    const user = userEvent.setup();
    renderAt("/contacts");
    await screen.findByRole("link", { name: "Alex Doe" });

    await user.click(screen.getByRole("button", { name: /New contact/ }));
    const dialog = await screen.findByRole("dialog", { name: "New contact" });
    expect(within(dialog).getByLabelText("Status")).toHaveValue("lead");
    await user.type(within(dialog).getByLabelText(/^Name/), "New Person");
    await user.type(within(dialog).getByLabelText("Email"), "new@example.com");
    await user.type(within(dialog).getByLabelText("Phone"), "+1 415 555 0199");
    await user.type(within(dialog).getByLabelText("Job title"), "Manager");
    await user.selectOptions(within(dialog).getByLabelText("Status"), "qualified");
    await user.click(within(dialog).getByRole("button", { name: "Create contact" }));

    expect(await screen.findByText("Contact created.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          name: "New Person",
          email: "new@example.com",
          phone: "+1 415 555 0199",
          job_title: "Manager",
          organization_id: null,
          status: "qualified",
        }),
      }),
    );
  });

  it("edits a contact and validates the email", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /contacts": () => jsonResponse(list([contact()])),
      "GET /organizations": () => jsonResponse(list([organization()])),
      "PATCH /contacts/1": () => jsonResponse(contact({ name: "Alex Doe Jr" })),
    });
    const user = userEvent.setup();
    renderAt("/contacts");
    await screen.findByRole("link", { name: "Alex Doe" });

    await user.click(screen.getByRole("button", { name: "Edit Alex Doe" }));
    const dialog = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(within(dialog).getByLabelText(/^Name/)).toHaveValue("Alex Doe");
    await user.clear(within(dialog).getByLabelText("Email"));
    await user.type(within(dialog).getByLabelText("Email"), "not-an-email");
    await user.clear(within(dialog).getByLabelText(/^Name/));
    await user.type(within(dialog).getByLabelText(/^Name/), "Alex Doe Jr");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();

    await user.clear(within(dialog).getByLabelText("Email"));
    await user.type(within(dialog).getByLabelText("Email"), "alex@acme.example");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Contact updated.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts/1",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("previews and deletes a contact", async () => {
    const fetchMock = mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /contacts": () => jsonResponse(list([contact()])),
      "GET /contacts/1/deletion": () =>
        jsonResponse({
          contact: { id: 1, name: "Alex Doe" },
          activities: 3,
          unlinked_deals: [{ id: 2, name: "Loyalty programme" }],
        }),
      "DELETE /contacts/1": () => jsonResponse(null, 204),
    });
    const user = userEvent.setup();
    renderAt("/contacts");
    await screen.findByRole("link", { name: "Alex Doe" });

    await user.click(screen.getByRole("button", { name: "Delete Alex Doe" }));
    const dialog = await screen.findByRole("dialog", { name: "Delete contact?" });
    expect(await within(dialog).findByText(/3 activities/)).toBeInTheDocument();
    expect(within(dialog).getByText(/Loyalty programme/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));

    expect(await screen.findByText("Contact deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows empty and error states", async () => {
    let failure = true;
    mockApi({
      "GET /meta": () => jsonResponse(meta),
      "GET /contacts": () => {
        if (failure) return jsonResponse({ detail: "Down" }, 500);
        return jsonResponse(list([]));
      },
    });
    const user = userEvent.setup();
    renderAt("/contacts");
    expect(await screen.findByText("Couldn't load contacts.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
  });
});
