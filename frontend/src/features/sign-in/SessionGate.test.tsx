import { useState } from "react";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { dashboard, list, meta, organization } from "../../test/fixtures";
import { jsonResponse, mockApi } from "../../test/api";
import { AppRoutes } from "../../app/router";
import { SessionContext, type SessionStatus } from "../../app/SessionProvider";
import { ThemeProvider } from "../../app/ThemeProvider";
import { renderAt } from "../../test/render";
import { fakeSession } from "../../test/session";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("SessionGate", () => {
  it("waits quietly while a saved session is checked", () => {
    const fetchMock = mockApi({});
    renderAt("/organizations", { session: fakeSession("checking") });
    expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("says when Accountable couldn't load, with a working Retry", async () => {
    const session = fakeSession("failed");
    renderAt("/", { session });
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load Accountable.");
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(session.retry).toHaveBeenCalledOnce();
  });

  it.each(["/", "/organizations", "/deals/12", "/nowhere"])(
    "shows only the sign-in screen at %s when signed out",
    (route) => {
      const fetchMock = mockApi({});
      renderAt(route, { session: fakeSession("signed-out") });
      expect(screen.getByRole("heading", { name: "Sign in" })).toBeInTheDocument();
      expect(screen.queryByRole("navigation", { name: "Main" })).not.toBeInTheDocument();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it("shows the page that was asked for once signed in", async () => {
    mockApi({
      "GET /organizations": () => jsonResponse(list([organization()])),
      "GET /meta": () => jsonResponse(meta),
      "GET /dashboard": () => jsonResponse(dashboard()),
    });
    function SignsIn() {
      const [status, setStatus] = useState<SessionStatus>("signed-out");
      const session = {
        ...fakeSession(status),
        signIn: async () => {
          setStatus("signed-in");
          return "signed-in" as const;
        },
      };
      return (
        <SessionContext.Provider value={session}>
          <MemoryRouter initialEntries={["/organizations"]}>
            <AppRoutes />
          </MemoryRouter>
        </SessionContext.Provider>
      );
    }
    render(
      <ThemeProvider>
        <QueryClientProvider client={new QueryClient()}>
          <SignsIn />
        </QueryClientProvider>
      </ThemeProvider>,
    );
    const user = userEvent.setup();
    await user.type(screen.getByLabelText("Email"), "priya.shah@acme.test");
    await user.type(screen.getByLabelText("Password"), "secret{Enter}");
    expect(await screen.findByRole("heading", { name: "Organizations" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Acme" })).toBeInTheDocument();
  });
});
