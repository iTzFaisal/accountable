import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { activity, contact, contactDetail, list, meta } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { renderAt } from "../../test/render";

function sentBody(fetchMock: ReturnType<typeof mockApi>, method: string): Record<string, unknown> {
  const call = fetchMock.mock.calls.find(([, init]) => init?.method === method);
  return JSON.parse(String(call?.[1]?.body)) as Record<string, unknown>;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function routes(overrides: Record<string, () => Response> = {}) {
  return {
    "GET /meta": () => jsonResponse(meta),
    "GET /contacts/1": () => jsonResponse(contactDetail()),
    "GET /contacts": () => jsonResponse(list([contact()])),
    "GET /organizations": () => jsonResponse(list([])),
    "GET /contacts/1/deletion": () =>
      jsonResponse({
        contact: { id: 1, name: "Alex Doe" },
        activities: 1,
        unlinked_deals: [{ id: 1, name: "Website redesign" }],
      }),
    "DELETE /contacts/1": () => jsonResponse(null, 204),
    ...overrides,
  };
}

describe("ContactDetailPage", () => {
  it("shows the details, timeline and deals led", async () => {
    mockApi(routes());
    renderAt("/contacts/1");

    expect(await screen.findByRole("heading", { name: "Alex Doe" })).toBeInTheDocument();
    expect(screen.getByText("Qualified")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "alex@acme.example" })).toHaveAttribute(
      "href",
      "mailto:alex@acme.example",
    );
    expect(screen.getByRole("link", { name: "+1 415 555 0100" })).toHaveAttribute(
      "href",
      "tel:+1 415 555 0100",
    );
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
    expect(screen.getByText("Called about the proposal.")).toBeInTheDocument();
    expect(screen.getByText("Moved from Qualified to Proposal")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Website redesign" })).toBeInTheDocument();
  });

  it("ends the details with who added the contact", async () => {
    mockApi(
      routes({
        "GET /contacts/1": () =>
          jsonResponse(
            contactDetail({ added_by: { id: "ana", name: "Ana Rivers" }, timeline: [] }),
          ),
      }),
    );
    renderAt("/contacts/1");

    const term = await screen.findByText("Added by");
    expect(term.nextElementSibling).toHaveTextContent("Ana Rivers");
  });

  it("shows empty timeline and deals, and an unlinked organization", async () => {
    mockApi(
      routes({
        "GET /contacts/1": () =>
          jsonResponse(
            contactDetail({
              timeline: [],
              deals_led: [],
              organization: null,
              email: null,
              phone: null,
              job_title: null,
            }),
          ),
      }),
    );
    renderAt("/contacts/1");
    expect(await screen.findByText("Nothing has happened yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
  });

  it("logs an activity and sends its follow-up", async () => {
    const fetchMock = mockApi(
      routes({
        "POST /contacts/1/activities": () =>
          jsonResponse(activity({ id: 9, description: "A new call" }), 201),
      }),
    );
    const user = userEvent.setup();
    renderAt("/contacts/1");
    await screen.findByRole("heading", { name: "Alex Doe" });

    await user.click(screen.getByRole("button", { name: /Log activity/ }));
    const dialog = await screen.findByRole("dialog", { name: "Log activity" });
    await user.click(within(dialog).getByRole("radio", { name: "Call" }));
    await user.type(within(dialog).getByLabelText(/^Description/), "A new call");
    await user.type(within(dialog).getByLabelText("Follow-up date"), "2026-11-25");
    await user.click(within(dialog).getByRole("button", { name: "Log activity" }));

    expect(await screen.findByText("Activity logged.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts/1/activities",
      expect.objectContaining({
        method: "POST",
        body: expect.stringContaining('"type":"call"'),
      }),
    );
    // The form's local time goes out as UTC with an offset (BR18).
    expect(sentBody(fetchMock, "POST").occurred_at).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:00Z$/);
  });

  it("edits and deletes an activity", async () => {
    const fetchMock = mockApi(
      routes({
        "PATCH /activities/1": () => jsonResponse(activity({ description: "Edited call" })),
        "DELETE /activities/1": () => jsonResponse(null, 204),
      }),
    );
    const user = userEvent.setup();
    renderAt("/contacts/1");
    await screen.findByText("Called about the proposal.");

    await user.click(screen.getByRole("button", { name: "Activity actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Edit/ }));
    const dialog = await screen.findByRole("dialog", { name: "Edit activity" });
    expect(within(dialog).getByLabelText(/^Description/)).toHaveValue("Called about the proposal.");
    // The stored UTC time shows in the browser's own timezone.
    const local = new Date("2026-11-17T10:00:00Z");
    const pad = (value: number) => String(value).padStart(2, "0");
    expect(within(dialog).getByLabelText(/^When/)).toHaveValue(
      `${local.getFullYear()}-${pad(local.getMonth() + 1)}-${pad(local.getDate())}T${pad(local.getHours())}:${pad(local.getMinutes())}`,
    );
    await user.clear(within(dialog).getByLabelText(/^Description/));
    await user.type(within(dialog).getByLabelText(/^Description/), "Edited call");
    await user.click(within(dialog).getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Activity updated.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/activities/1",
      expect.objectContaining({ method: "PATCH" }),
    );
    expect(sentBody(fetchMock, "PATCH").occurred_at).toBe("2026-11-17T10:00:00Z");

    await user.click(screen.getByRole("button", { name: "Activity actions" }));
    await user.click(screen.getByRole("menuitem", { name: /Delete/ }));
    const confirm = await screen.findByRole("dialog", { name: "Delete this activity?" });
    await user.click(within(confirm).getByRole("button", { name: "Delete activity" }));
    expect(await screen.findByText("Activity deleted.")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/activities/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("deletes the contact and returns to the list", async () => {
    const fetchMock = mockApi(routes());
    const user = userEvent.setup();
    renderAt("/contacts/1");
    await screen.findByRole("heading", { name: "Alex Doe" });

    await user.click(screen.getByRole("button", { name: /Delete/ }));
    const dialog = await screen.findByRole("dialog", { name: "Delete contact?" });
    expect(await within(dialog).findByText(/Website redesign/)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    expect(await screen.findByRole("heading", { name: "Contacts" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/contacts/1",
      expect.objectContaining({ method: "DELETE" }),
    );
  });

  it("shows an error and retries", async () => {
    let failure = true;
    mockApi(
      routes({
        "GET /contacts/1": () => {
          if (failure) return jsonResponse({ detail: "Down" }, 500);
          return jsonResponse(contactDetail());
        },
      }),
    );
    const user = userEvent.setup();
    renderAt("/contacts/1");
    expect(await screen.findByText("Couldn't load this contact.")).toBeInTheDocument();
    failure = false;
    await user.click(screen.getByRole("button", { name: /Retry/ }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Alex Doe" })).toBeInTheDocument(),
    );
  });
});
