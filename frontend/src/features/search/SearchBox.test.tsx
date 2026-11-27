import { act, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, mockApi } from "../../test/api";
import { renderWithProviders } from "../../test/render";
import { SearchBox } from "./SearchBox";
import type { SearchGroup, SearchHit, SearchResults } from "./types";

function group(items: SearchHit[] = [], hasMore = false): SearchGroup {
  return { items, has_more: hasMore };
}

function results(parts: Partial<SearchResults> = {}): SearchResults {
  return { organizations: group(), contacts: group(), deals: group(), ...parts };
}

const NORTH = results({
  organizations: group([{ id: 3, name: "Northwind Logistics", detail: "Logistics" }]),
  contacts: group([{ id: 7, name: "Nora North", detail: "Northwind Logistics" }], true),
  deals: group([{ id: 9, name: "Northern rollout", detail: "Contoso · New" }]),
});

function Location() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname + location.search}</p>;
}

function renderSearchBox() {
  return renderWithProviders(
    <>
      <SearchBox />
      <Routes>
        <Route path="*" element={<Location />} />
      </Routes>
    </>,
  );
}

function searchCalls(fetchMock: ReturnType<typeof mockApi>): string[] {
  return fetchMock.mock.calls
    .map(([input]) => new URL(String(input), "http://localhost"))
    .filter((url) => url.pathname === "/api/search")
    .map((url) => url.searchParams.get("q") ?? "");
}

/** Answers each search from `answers` by its text, or with NORTH. */
function mockSearch(answers: Record<string, () => Response | Promise<Response>> = {}) {
  const fetchMock = mockApi({
    "GET /search": () => {
      const calls = searchCalls(fetchMock);
      const answer = answers[calls[calls.length - 1] ?? ""];
      return answer ? answer() : jsonResponse(NORTH);
    },
  });
  return fetchMock;
}

/** Moves the clock on, and lets the request that a timer started reach fetch. */
async function wait(ms: number) {
  await act(async () => {
    vi.advanceTimersByTime(ms);
  });
}

/** The popup's message; the live region repeats it for screen readers. */
async function findMessage(text: string) {
  const status = await screen.findByRole("status");
  await vi.waitFor(() => expect(status).toHaveTextContent(text));
  return screen.getAllByText(text).find((element) => element !== status);
}

function setup() {
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi) });
  const view = renderSearchBox();
  const box = screen.getByRole("combobox", { name: "Search all records" });
  return { user, box, ...view };
}

async function typeAndSettle(
  user: ReturnType<typeof userEvent.setup>,
  box: HTMLElement,
  text: string,
) {
  await user.type(box, text);
  await wait(250);
}

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("SearchBox", () => {
  it("is labelled, has a placeholder, takes 120 characters and offers a clear button", async () => {
    mockSearch();
    const { user, box } = setup();
    expect(box).toHaveAttribute("placeholder", "Organization, contact or deal");
    expect(box).toHaveAttribute("maxLength", "120");
    expect(box).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Clear search" })).not.toBeInTheDocument();

    await user.type(box, "acme");
    await user.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box).toHaveValue("");
    expect(box).toHaveFocus();
  });

  it("sends nothing before 250 ms or for blank text", async () => {
    const fetchMock = mockSearch();
    const { user, box } = setup();
    await user.type(box, "   ");
    await wait(400);
    expect(searchCalls(fetchMock)).toEqual([]);

    await user.type(box, "north");
    await wait(150);
    expect(searchCalls(fetchMock)).toEqual([]);
    await wait(100);
    expect(searchCalls(fetchMock)).toEqual(["north"]);
  });

  it("shows the groups in order, leaves out empty ones, and links Show all to the table", async () => {
    mockSearch({
      north: () =>
        jsonResponse(results({ contacts: NORTH.contacts, organizations: NORTH.organizations })),
    });
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");

    const listbox = await screen.findByRole("listbox", { name: "Search results" });
    expect(box).toHaveAttribute("aria-expanded", "true");
    expect(box).toHaveAttribute("aria-controls", listbox.id);
    const groups = within(listbox).getAllByRole("group");
    expect(groups.map((element) => element.getAttribute("aria-labelledby"))).toHaveLength(2);
    expect(within(listbox).getByRole("group", { name: "Organizations" })).toBe(groups[0]);
    expect(within(listbox).getByRole("group", { name: "Contacts" })).toBe(groups[1]);
    expect(within(listbox).queryByRole("group", { name: "Deals" })).not.toBeInTheDocument();
    expect(
      within(groups[0]).getByRole("option", { name: /^Northwind Logistics/ }),
    ).toHaveTextContent("Logistics");

    await user.click(within(groups[1]).getByRole("option", { name: "Show all in Contacts" }));
    expect(screen.getByTestId("location")).toHaveTextContent("/contacts?q=north");
    expect(box).toHaveValue("");
  });

  it("moves with Down and Up, wrapping, and Enter opens the highlighted result", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    const options = await screen.findAllByRole("option");
    expect(options).toHaveLength(4);

    await user.keyboard("{ArrowUp}");
    expect(options[3]).toHaveAttribute("aria-selected", "true");
    expect(box).toHaveAttribute("aria-activedescendant", options[3].id);
    await user.keyboard("{ArrowDown}");
    expect(options[0]).toHaveAttribute("aria-selected", "true");
    await user.keyboard("{ArrowDown}{ArrowDown}");
    expect(options[2]).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Enter}");
    expect(screen.getByTestId("location")).toHaveTextContent("/contacts");
    expect(screen.getByTestId("location")).toHaveTextContent("/contacts?q=north");
  });

  it("opens the first result on Enter when nothing is highlighted, then clears and closes", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await screen.findByRole("listbox");

    await user.keyboard("{Enter}");
    expect(screen.getByTestId("location")).toHaveTextContent("/organizations/3");
    expect(box).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box).toHaveAttribute("aria-expanded", "false");
  });

  it("opens a result by mouse", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await user.click(await screen.findByRole("option", { name: /Northern rollout/ }));
    expect(screen.getByTestId("location")).toHaveTextContent("/deals/9");
  });

  it("closes on Esc, clears on a second Esc, and reopens when focus returns", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await screen.findByRole("listbox");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    expect(box).toHaveValue("north");

    await user.tab();
    await user.click(box);
    expect(await screen.findByRole("listbox")).toBeInTheDocument();

    await user.keyboard("{Escape}{Escape}");
    expect(box).toHaveValue("");
  });

  it("closes when Tab leaves the box", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await screen.findByRole("listbox");
    await user.tab();
    expect(box).not.toHaveFocus();
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
  });

  it("announces the number of results politely", async () => {
    mockSearch();
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await screen.findByRole("listbox");
    expect(screen.getByRole("status")).toHaveTextContent("3 results");
  });

  it("says Searching on a first search, then that nothing matches", async () => {
    let answer: (response: Response) => void = () => {};
    mockSearch({
      zzz: () =>
        new Promise<Response>((resolve) => {
          answer = resolve;
        }),
    });
    const { user, box } = setup();
    await typeAndSettle(user, box, "zzz");
    expect(await findMessage("Searching")).toBeVisible();

    await act(async () => answer(jsonResponse(results())));
    expect(await findMessage("No records match your search.")).toBeVisible();
  });

  it("keeps the last results while the next search loads", async () => {
    mockSearch({ northw: () => new Promise<Response>(() => {}) });
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    await screen.findByRole("option", { name: /Northern rollout/ });

    await typeAndSettle(user, box, "w");
    expect(screen.getByRole("option", { name: /Northern rollout/ })).toBeInTheDocument();
    expect(screen.queryByText("Searching")).not.toBeInTheDocument();
  });

  it("says it couldn't search, and Retry searches again", async () => {
    let fail = true;
    const fetchMock = mockSearch({
      north: () => (fail ? jsonResponse({ detail: "Down" }, 503) : jsonResponse(NORTH)),
    });
    const { user, box } = setup();
    await typeAndSettle(user, box, "north");
    expect(await findMessage("Couldn't search.")).toBeVisible();

    fail = false;
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("listbox")).toBeInTheDocument();
    expect(searchCalls(fetchMock)).toEqual(["north", "north"]);
  });

  it("never lets a slow old reply replace a newer one", async () => {
    let answerOld: (response: Response) => void = () => {};
    const OLD = results({ deals: group([{ id: 1, name: "Old reply", detail: null }]) });
    mockSearch({
      nor: () =>
        new Promise<Response>((resolve) => {
          answerOld = resolve;
        }),
    });
    const { user, box } = setup();
    await typeAndSettle(user, box, "nor");
    await typeAndSettle(user, box, "th");
    expect(await screen.findByRole("option", { name: /^Northwind Logistics/ })).toBeInTheDocument();

    await act(async () => answerOld(jsonResponse(OLD)));
    expect(screen.queryByRole("option", { name: /Old reply/ })).not.toBeInTheDocument();
    expect(screen.getByRole("option", { name: /^Northwind Logistics/ })).toBeInTheDocument();
  });
});
