import { vi } from "vitest";
import type { SessionStatus, SessionValue } from "../app/SessionProvider";

/** A session with no supabase-js behind it, so no unit test reaches the network. */
export function fakeSession(status: SessionStatus = "signed-in"): SessionValue {
  return {
    status,
    signIn: vi.fn(async () => "signed-in" as const),
    signOut: vi.fn(async () => undefined),
    retry: vi.fn(),
  };
}
