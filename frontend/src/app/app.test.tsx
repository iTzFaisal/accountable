import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { Providers } from "./providers";
import { contact, dashboard, deal, list, meta, organization, pipeline } from "../test/fixtures";
import { jsonResponse, mockApi } from "../test/api";
import { fakeAuthClient } from "../test/fakeAuth";

const signedIn = fakeAuthClient();
vi.mock("../lib/supabase", () => ({ authClientFor: () => signedIn.client }));

beforeEach(() => {
  window.history.pushState({}, "", "/");
});

const SECTIONS = [
  { path: "/", heading: "Dashboard" },
  { path: "/organizations", heading: "Organizations" },
  { path: "/contacts", heading: "Contacts" },
  { path: "/deals", heading: "Deals" },
  { path: "/pipeline", heading: "Pipeline" },
];

function mockSections() {
  mockApi({
    "GET /dashboard": () => jsonResponse(dashboard()),
    "GET /meta": () => jsonResponse(meta),
    "GET /pipeline": () => jsonResponse(pipeline()),
    "GET /organizations": () => jsonResponse(list([organization()])),
    "GET /contacts": () => jsonResponse(list([contact()])),
    "GET /deals": () => jsonResponse(list([deal()])),
  });
}

/** The top bar, with the search box and the user menu, and no theme button anywhere. */
async function expectTopBar() {
  const bar = await screen.findByRole("group", { name: "Top bar" });
  expect(within(bar).getByRole("combobox", { name: "Search all records" })).toBeInTheDocument();
  expect(
    await within(bar).findByRole("button", { name: "User menu, Priya Shah" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Switch to (dark|light) mode/ })).toBeNull();
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("app shell", () => {
  it("lands on the dashboard and navigates to a section", async () => {
    mockApi({
      "GET /dashboard": () => jsonResponse(dashboard()),
      "GET /meta": () => jsonResponse(meta),
      "GET /organizations": () => jsonResponse(list([organization()])),
    });
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByRole("heading", { name: "Dashboard" })).toBeInTheDocument();
    expect(screen.getByText("Revenue won this month")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Organizations" }));
    expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
  });

  it.each(SECTIONS)(
    "puts the top bar on $heading and no theme button",
    async ({ path, heading }) => {
      mockSections();
      window.history.pushState({}, "", path);
      render(<App />);
      expect(await screen.findByRole("heading", { name: heading, level: 1 })).toBeInTheDocument();
      await expectTopBar();
    },
  );

  it("shows the not-found page for an unknown route, with the top bar", async () => {
    window.history.pushState({}, "", "/does-not-exist");
    render(<App />);
    expect(await screen.findByText("This page does not exist.")).toBeInTheDocument();
    await expectTopBar();
    expect(screen.getByRole("link", { name: /Back to dashboard/ })).toBeInTheDocument();
  });
});

describe("error boundary", () => {
  it("shows a recoverable message when a screen throws", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    function Boom(): never {
      throw new Error("boom");
    }
    render(
      <Providers>
        <Boom />
      </Providers>,
    );
    await waitFor(() =>
      expect(screen.getByText("Something went wrong on this screen.")).toBeInTheDocument(),
    );
    expect(screen.getByRole("button", { name: "Reload" })).toBeInTheDocument();
    consoleError.mockRestore();
  });
});
