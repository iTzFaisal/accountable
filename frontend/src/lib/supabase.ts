import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppConfig } from "./config";

/** The parts of supabase-js's auth client the app uses, so tests can stand in for it. */
export type AuthClient = Pick<
  SupabaseClient["auth"],
  "getSession" | "onAuthStateChange" | "refreshSession" | "signInWithPassword" | "signOut"
>;

let client: { key: string; auth: AuthClient } | null = null;

/**
 * One auth client per page: two would race over the same stored session.
 * supabase-js keeps the session in localStorage, renews it while the app is
 * open, and tells the other tabs when this one signs out (SI5, SI6).
 */
export function authClientFor(config: AppConfig): AuthClient {
  const key = `${config.supabaseUrl} ${config.supabasePublishableKey}`;
  if (client?.key !== key) {
    const supabase = createClient(config.supabaseUrl, config.supabasePublishableKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false },
    });
    client = { key, auth: supabase.auth };
  }
  return client.auth;
}
