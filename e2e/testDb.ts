import path from "node:path";

/** One temporary database for the whole end-to-end run. */
export const testDbPath =
  process.env.ACCOUNTABLE_E2E_DB_PATH ??
  path.join(process.cwd(), "test-results", "e2e", "accountable-e2e.db");
