import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { DealFormDialog } from "./DealFormDialog";
import type { Deal, StageKey } from "../../api/types";

const meta = {
  today: "2026-11-18",
  stages: [],
  contact_statuses: ["lead", "qualified", "customer"],
  activity_types: ["note", "call", "email"],
  page_size: 20,
};

const organizations = {
  items: [
    {
      id: 1,
      name: "Acme",
      website: null,
      industry: null,
      notes: null,
      created_at: "",
      updated_at: "",
    },
  ],
  page: 1,
  page_size: 20,
  total: 1,
  pages: 1,
};

const contacts = { items: [], page: 1, page_size: 20, total: 0, pages: 1 };

function json(body: unknown, status = 200) {
  return Promise.resolve({
    ok: status < 400,
    status,
    json: async () => body,
  } as Response);
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = String(input);
    if (url.includes("/meta")) return json(meta);
    if (url.includes("/organizations")) return json(organizations);
    if (url.includes("/contacts")) return json(contacts);
    return json({ detail: "Not found" }, 404);
  });
  vi.stubGlobal("fetch", fetchMock);
});

function renderDialog(
  props: {
    defaultStage?: StageKey;
    deal?: Deal | null;
  } = {},
) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 } },
  });
  const onOpenChange = vi.fn();
  render(
    <QueryClientProvider client={queryClient}>
      <DealFormDialog open onOpenChange={onOpenChange} {...props} />
    </QueryClientProvider>,
  );
  return { onOpenChange };
}

const wonDeal: Deal = {
  id: 7,
  name: "Closed win",
  organization: { id: 1, name: "Acme" },
  main_contact: null,
  stage: "won",
  stage_label: "Won",
  value_cents: 2_400_000,
  probability: 100,
  expected_revenue_cents: 2_400_000,
  close_date: "2026-12-15",
  position: 1,
  is_late: false,
  created_at: "2026-10-01T10:00:00Z",
  updated_at: "2026-11-01T10:00:00Z",
  added_by: null,
  changed_by: null,
};

describe("DealFormDialog", () => {
  it("preselects New from the deals table", async () => {
    renderDialog();
    expect(screen.getByLabelText(/^Stage/)).toHaveValue("new");
    expect(screen.getByLabelText(/^Probability/)).toHaveValue(10);
    await waitFor(() => expect(screen.getByLabelText(/^Close date/)).toHaveValue("2026-11-18"));
    await screen.findByRole("option", { name: "Acme" });
  });

  it("preselects the column stage from the board", async () => {
    renderDialog({ defaultStage: "proposal" });
    expect(screen.getByLabelText(/^Stage/)).toHaveValue("proposal");
    expect(screen.getByLabelText(/^Probability/)).toHaveValue(50);
  });

  it("drives probability on stage change and keeps a manual value", async () => {
    const user = userEvent.setup();
    renderDialog();
    await waitFor(() => expect(screen.getByLabelText(/^Close date/)).toHaveValue("2026-11-18"));
    const stage = screen.getByLabelText(/^Stage/);
    const probability = screen.getByLabelText(/^Probability/);

    await user.selectOptions(stage, "proposal");
    expect(probability).toHaveValue(50);

    await user.clear(probability);
    await user.type(probability, "37");
    expect(probability).toHaveValue(37);

    await user.type(screen.getByLabelText(/^Value/), "24000");
    expect(probability).toHaveValue(37);

    await user.selectOptions(stage, "qualified");
    expect(probability).toHaveValue(25);
  });

  it("disables the close date in a closed stage with its helper", async () => {
    const user = userEvent.setup();
    renderDialog();
    // The form takes today from /api/meta once it loads; choose a stage after that.
    await waitFor(() => expect(screen.getByLabelText(/^Close date/)).toHaveValue("2026-11-18"));
    await user.selectOptions(screen.getByLabelText(/^Stage/), "won");
    expect(screen.getByLabelText(/^Close date/)).toBeDisabled();
    expect(screen.getByText("The close date will be set to today.")).toBeInTheDocument();
    expect(screen.getByLabelText(/^Probability/)).toHaveValue(100);
  });

  it("leaves the date editable when editing a closed deal without a stage change", async () => {
    renderDialog({ deal: wonDeal });
    expect(screen.getByLabelText(/^Stage/)).toHaveValue("won");
    expect(screen.getByLabelText(/^Close date/)).toBeEnabled();
    expect(screen.queryByText("The close date will be set to today.")).not.toBeInTheDocument();
    await screen.findByRole("option", { name: "Acme" });
  });

  it("renders field errors under the fields", async () => {
    const user = userEvent.setup();
    renderDialog();
    await user.click(screen.getByRole("button", { name: "Create deal" }));
    expect(await screen.findByText("Enter a name.")).toBeInTheDocument();
    expect(screen.getByText("Choose an organization.")).toBeInTheDocument();
    expect(screen.getByText("Enter a value of 0 or more.")).toBeInTheDocument();
  });

  it("disables submit while the request is in flight", async () => {
    fetchMock.mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.includes("/meta")) return json(meta);
      if (url.includes("/organizations")) return json(organizations);
      if (url.includes("/contacts")) return json(contacts);
      if (init?.method === "POST" && url.endsWith("/deals")) {
        return new Promise<Response>(() => {});
      }
      return json({ detail: "Not found" }, 404);
    });
    const user = userEvent.setup();
    renderDialog();
    await screen.findByRole("option", { name: "Acme" });
    await user.type(screen.getByLabelText(/^Name/), "Website redesign");
    await user.selectOptions(screen.getByLabelText(/^Organization/), "1");
    await user.type(screen.getByLabelText(/^Value/), "24000");
    await user.click(screen.getByRole("button", { name: "Create deal" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled());
  });
});
