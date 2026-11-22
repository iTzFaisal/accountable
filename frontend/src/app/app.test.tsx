import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";
import { Providers } from "./providers";
import { dashboard, list, meta, organization } from "../test/fixtures";
import { jsonResponse, mockApi } from "../test/api";

beforeEach(() => {
  window.history.pushState({}, "", "/");
});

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
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Skip to main content" })).toBeInTheDocument();

    const nav = screen.getByRole("navigation", { name: "Main" });
    await user.click(within(nav).getByRole("link", { name: "Organizations" }));
    expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
  });

  it("shows the not-found page for an unknown route", async () => {
    window.history.pushState({}, "", "/does-not-exist");
    render(<App />);
    expect(await screen.findByText("This page does not exist.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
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
