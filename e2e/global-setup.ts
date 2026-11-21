import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { testDbPath } from "./testDb";

export default async function globalSetup() {
  fs.mkdirSync(path.dirname(testDbPath), { recursive: true });
  // The servers may already be running, so reset the schema in place rather
  // than unlinking a database file an open connection still points at.
  execFileSync("uv", ["run", "--directory", "backend", "python", "-m", "app.seed"], {
    cwd: process.cwd(),
    env: { ...process.env, ACCOUNTABLE_DB_PATH: testDbPath },
    stdio: "inherit",
  });
}
