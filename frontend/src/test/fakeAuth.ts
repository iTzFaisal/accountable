import { vi } from "vitest";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import type { AuthClient } from "../lib/supabase";

type Listener = (event: AuthChangeEvent, session: Session | null) => void;

export function fakeSessionFor(accessToken = "token-1"): Session {
  return {
    access_token: accessToken,
    refresh_token: `refresh-${accessToken}`,
    token_type: "bearer",
    expires_in: 3600,
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    user: {
      id: "5c0f7c1e-0d8a-4f0e-9a55-2f6f1f4d7a10",
      aud: "authenticated",
      email: "priya.shah@acme.test",
      app_metadata: {},
      user_metadata: {},
      created_at: "2026-11-01T00:00:00Z",
    },
  };
}

/**
 * Stands in for supabase-js's auth client: it holds a session, tells its
 * listeners about changes the way supabase-js does, and never touches the network.
 */
export function fakeAuthClient(initial: Session | null = fakeSessionFor()) {
  let session = initial;
  const listeners = new Set<Listener>();
  const emit = (event: AuthChangeEvent, next: Session | null) => {
    session = next;
    for (const listener of listeners) listener(event, next);
  };
  const auth = {
    getSession: vi.fn(async () => ({ data: { session }, error: null })),
    onAuthStateChange: vi.fn((listener: Listener) => {
      listeners.add(listener);
      queueMicrotask(() => listener("INITIAL_SESSION", session));
      return { data: { subscription: { unsubscribe: () => listeners.delete(listener) } } };
    }),
    refreshSession: vi.fn(async () => ({
      data: { session: null, user: null },
      error: { name: "AuthApiError", status: 400, code: "refresh_token_not_found" },
    })),
    signInWithPassword: vi.fn(async () => {
      emit("SIGNED_IN", fakeSessionFor());
      return { data: { session, user: session?.user ?? null }, error: null };
    }),
    signOut: vi.fn(async () => {
      emit("SIGNED_OUT", null);
      return { error: null };
    }),
  };
  return { auth, client: auth as unknown as AuthClient, emit };
}
