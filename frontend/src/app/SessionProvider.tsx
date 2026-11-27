import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { AuthError } from "@supabase/supabase-js";
import { connectSession } from "../api/client";
import { forgetConfig, loadConfig } from "../lib/config";
import { authClientFor, type AuthClient } from "../lib/supabase";

export type SessionStatus = "checking" | "failed" | "signed-out" | "ended" | "signed-in";
export type SignInOutcome = "signed-in" | "wrong-password" | "too-many-tries" | "failed";

export interface SessionValue {
  status: SessionStatus;
  signIn: (email: string, password: string) => Promise<SignInOutcome>;
  signOut: () => Promise<void>;
  retry: () => void;
}

export const SessionContext = createContext<SessionValue | null>(null);

export function signInOutcome(error: AuthError | null): SignInOutcome {
  if (!error) return "signed-in";
  if (error.status === 429 || error.code === "over_request_rate_limit") return "too-many-tries";
  if (error.code === "invalid_credentials") return "wrong-password";
  return "failed";
}

function useAuthClient(attempt: number, onFailure: () => void): AuthClient | null {
  const [auth, setAuth] = useState<AuthClient | null>(null);
  useEffect(() => {
    let current = true;
    loadConfig().then(
      (config) => {
        if (current) setAuth(authClientFor(config));
      },
      () => {
        if (current) onFailure();
      },
    );
    return () => {
      current = false;
    };
  }, [attempt, onFailure]);
  return auth;
}

/** Follows the supabase-js session and hands its token to the API client. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<SessionStatus>("checking");
  const [attempt, setAttempt] = useState(0);
  const ending = useRef(false);
  const markFailed = useCallback(() => setStatus("failed"), []);
  const auth = useAuthClient(attempt, markFailed);

  useEffect(() => {
    if (!auth) return;
    const { data } = auth.onAuthStateChange((_event, session) => {
      if (session) {
        ending.current = false;
        setStatus("signed-in");
        return;
      }
      // Signed out here or in another tab: the next person must never see this one's data.
      queryClient.clear();
      setStatus(ending.current ? "ended" : "signed-out");
    });
    connectSession({
      accessToken: async () => (await auth.getSession()).data.session?.access_token ?? null,
      renew: async () => {
        const { data: renewed, error } = await auth.refreshSession();
        return error ? null : (renewed.session?.access_token ?? null);
      },
      end: () => {
        ending.current = true;
        queryClient.clear();
        setStatus("ended");
        void auth.signOut({ scope: "local" });
      },
    });
    return () => {
      data.subscription.unsubscribe();
      connectSession(null);
    };
  }, [auth, queryClient]);

  const signIn = useCallback(
    async (email: string, password: string) => {
      if (!auth) return "failed";
      try {
        const { error } = await auth.signInWithPassword({ email, password });
        return signInOutcome(error);
      } catch {
        return "failed";
      }
    },
    [auth],
  );

  const signOut = useCallback(async () => {
    ending.current = false;
    // Local scope: this browser and its tabs sign out; other devices stay signed in (SI6).
    await auth?.signOut({ scope: "local" });
  }, [auth]);

  const retry = useCallback(() => {
    forgetConfig();
    setStatus("checking");
    setAttempt((count) => count + 1);
  }, []);

  const value = useMemo(
    () => ({ status, signIn, signOut, retry }),
    [status, signIn, signOut, retry],
  );
  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error("useSession must be used inside SessionProvider");
  return value;
}
