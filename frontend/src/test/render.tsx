import type { ReactElement, ReactNode } from "react";
import { render } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { MemoryRouter } from "react-router-dom";
import { Toaster } from "sonner";
import { AppRoutes } from "../app/router";
import { SessionContext, type SessionValue } from "../app/SessionProvider";
import { ThemeProvider } from "../app/ThemeProvider";
import { fakeSession } from "./session";

interface RenderOptions {
  /** Signed in by default; pass a session to test the other states. */
  session?: SessionValue;
}

function testQueryClient() {
  return new QueryClient({
    defaultOptions: {
      queries: { retry: false, staleTime: Infinity },
      mutations: { retry: false },
    },
  });
}

function Wrapper({
  queryClient,
  session,
  children,
}: {
  queryClient: QueryClient;
  session: SessionValue;
  children: ReactNode;
}) {
  return (
    <ThemeProvider>
      <QueryClientProvider client={queryClient}>
        <SessionContext.Provider value={session}>
          {children}
          <Toaster />
        </SessionContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export function renderAt(route: string, options: RenderOptions = {}) {
  const queryClient = testQueryClient();
  const session = options.session ?? fakeSession();
  const view = render(
    <Wrapper queryClient={queryClient} session={session}>
      <MemoryRouter initialEntries={[route]}>
        <AppRoutes />
      </MemoryRouter>
    </Wrapper>,
  );
  return { ...view, queryClient, session };
}

export function renderWithProviders(ui: ReactElement, options: RenderOptions = {}) {
  const queryClient = testQueryClient();
  const session = options.session ?? fakeSession();
  const view = render(
    <Wrapper queryClient={queryClient} session={session}>
      <MemoryRouter>{ui}</MemoryRouter>
    </Wrapper>,
  );
  return { ...view, queryClient, session };
}
