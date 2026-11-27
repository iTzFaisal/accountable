import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { AuthError } from "@supabase/supabase-js";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiRequest } from "../api/client";
import { forgetConfig } from "../lib/config";
import { jsonResponse, mockApi } from "../test/api";
import { fakeAuthClient } from "../test/fakeAuth";
import { SessionProvider, signInOutcome, useSession } from "./SessionProvider";

let fake = fakeAuthClient();
vi.mock("../lib/supabase", () => ({ authClientFor: () => fake.client }));

function Probe() {
  const { status, signIn, signOut } = useSession();
  return (
    <div>
      <p>Status: {status}</p>
      <button onClick={() => void signOut()}>Sign out</button>
      <button onClick={() => void signIn("priya.shah@acme.test", "secret")}>Sign in</button>
    </div>
  );
}

function renderProvider() {
  const queryClient = new QueryClient();
  queryClient.setQueryData(["dashboard"], { secret: "last person's data" });
  render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider>
        <Probe />
      </SessionProvider>
    </QueryClientProvider>,
  );
  return queryClient;
}

beforeEach(() => {
  forgetConfig();
  mockApi({});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SessionProvider", () => {
  it("goes from checking to signed in with a saved session", async () => {
    fake = fakeAuthClient();
    renderProvider();
    expect(screen.getByText("Status: checking")).toBeInTheDocument();
    expect(await screen.findByText("Status: signed-in")).toBeInTheDocument();
  });

  it("goes from checking to signed out without one", async () => {
    fake = fakeAuthClient(null);
    renderProvider();
    expect(await screen.findByText("Status: signed-out")).toBeInTheDocument();
  });

  it("signs in through supabase-js", async () => {
    fake = fakeAuthClient(null);
    renderProvider();
    await screen.findByText("Status: signed-out");
    await userEvent.click(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Status: signed-in")).toBeInTheDocument();
    expect(fake.auth.signInWithPassword).toHaveBeenCalledWith({
      email: "priya.shah@acme.test",
      password: "secret",
    });
  });

  it("signing out clears every cached query and keeps other devices signed in", async () => {
    fake = fakeAuthClient();
    const queryClient = renderProvider();
    await screen.findByText("Status: signed-in");
    await userEvent.click(screen.getByRole("button", { name: "Sign out" }));
    expect(await screen.findByText("Status: signed-out")).toBeInTheDocument();
    expect(fake.auth.signOut).toHaveBeenCalledWith({ scope: "local" });
    expect(queryClient.getQueryData(["dashboard"])).toBeUndefined();
  });

  it("a sign-out in another tab signs this one out too", async () => {
    fake = fakeAuthClient();
    const queryClient = renderProvider();
    await screen.findByText("Status: signed-in");
    act(() => fake.emit("SIGNED_OUT", null));
    expect(await screen.findByText("Status: signed-out")).toBeInTheDocument();
    expect(queryClient.getQueryData(["dashboard"])).toBeUndefined();
  });

  it("a session that can't be renewed ends, and says so", async () => {
    fake = fakeAuthClient();
    const queryClient = renderProvider();
    await screen.findByText("Status: signed-in");
    mockApi({ "GET /meta": () => jsonResponse({ detail: "Sign in to continue." }, 401) });
    await act(async () => {
      await expect(apiRequest("/meta")).rejects.toMatchObject({ status: 401 });
    });
    expect(await screen.findByText("Status: ended")).toBeInTheDocument();
    expect(fake.auth.refreshSession).toHaveBeenCalledOnce();
    expect(queryClient.getQueryData(["dashboard"])).toBeUndefined();
  });

  it("reports a configuration that can't be loaded", async () => {
    fake = fakeAuthClient();
    mockApi({ "GET /config.json": () => jsonResponse({ detail: "down" }, 502) });
    renderProvider();
    expect(await screen.findByText("Status: failed")).toBeInTheDocument();
  });

  it("hands the API client the current access token", async () => {
    fake = fakeAuthClient();
    renderProvider();
    await screen.findByText("Status: signed-in");
    const fetchMock = mockApi({ "GET /meta": () => jsonResponse({}) });
    await apiRequest("/meta");
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const headers = (fetchMock.mock.calls[0][1] as RequestInit).headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer token-1");
  });
});

describe("signInOutcome", () => {
  const error = (status: number, code?: string) => ({ status, code }) as AuthError;

  it("reads supabase-js errors", () => {
    expect(signInOutcome(null)).toBe("signed-in");
    expect(signInOutcome(error(400, "invalid_credentials"))).toBe("wrong-password");
    expect(signInOutcome(error(429, "over_request_rate_limit"))).toBe("too-many-tries");
    expect(signInOutcome(error(429))).toBe("too-many-tries");
    expect(signInOutcome(error(0))).toBe("failed");
    expect(signInOutcome(error(500, "unexpected_failure"))).toBe("failed");
  });
});

describe("useSession", () => {
  it("needs the provider", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(() => render(<Probe />)).toThrow("useSession must be used inside SessionProvider");
  });
});
