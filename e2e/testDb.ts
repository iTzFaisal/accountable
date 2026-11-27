import path from "node:path";
import { STUB_PUBLISHABLE_KEY } from "./stub/people.mjs";

/** One temporary database for the whole end-to-end run. */
export const testDbPath =
  process.env.ACCOUNTABLE_E2E_DB_PATH ??
  path.join(process.cwd(), "test-results", "e2e", "accountable-e2e.db");

export const STUB_PORT = 8002;
export const API_PORT = 8001;
export const WEB_PORT = 5174;
export const STUB_URL = `http://127.0.0.1:${STUB_PORT}`;

/** Where the browser state signed in as the default person is saved. */
export const signedInStatePath = path.join(
  process.cwd(),
  "test-results",
  "e2e",
  "signed-in.json",
);

/**
 * Every setting the backend and the seed read, set here so the developer's
 * `.env` can never reach the run: the environment always wins over it.
 */
export function backendEnv(): Record<string, string> {
  return {
    ...(process.env as Record<string, string>),
    ACCOUNTABLE_DB_PATH: testDbPath,
    SUPABASE_URL: STUB_URL,
    SUPABASE_PUBLISHABLE_KEY: STUB_PUBLISHABLE_KEY,
    DATABASE_URL: "",
  };
}
