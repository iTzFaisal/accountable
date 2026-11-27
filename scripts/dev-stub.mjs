// Runs the app against the stand-in for Supabase Auth, for ui-check: the
// stand-in on 8003, the local-mode backend on 8004 with a throwaway database,
// and Vite on 5175. Every setting is given here so `.env` can't reach them.

import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { PASSWORD, PEOPLE, STUB_PUBLISHABLE_KEY } from "../e2e/stub/people.mjs";
import { startStub } from "../e2e/stub/server.mjs";

const STUB_PORT = 8003;
const BACKEND_PORT = 8004;
const FRONTEND_PORT = 5175;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const IS_WINDOWS = process.platform === "win32";

function startChild(name, command, args, env) {
  // Windows needs a shell to run `npm.cmd` and `uv.exe` from PATH.
  const child = spawn(command, args, {
    cwd: ROOT,
    env: { ...process.env, ...env },
    stdio: "inherit",
    shell: IS_WINDOWS,
  });
  child.name = name;
  return child;
}

function startBackend(stubUrl) {
  const databaseDir = mkdtempSync(path.join(tmpdir(), "accountable-stub-"));
  return startChild(
    "backend",
    "uv",
    [
      "run",
      "--directory",
      "backend",
      "uvicorn",
      "app.main:local_app",
      "--factory",
      "--host",
      "127.0.0.1",
      "--port",
      String(BACKEND_PORT),
    ],
    {
      ACCOUNTABLE_DB_PATH: path.join(databaseDir, "accountable.db"),
      SUPABASE_URL: stubUrl,
      SUPABASE_PUBLISHABLE_KEY: STUB_PUBLISHABLE_KEY,
      DATABASE_URL: "",
    },
  );
}

function startFrontend() {
  return startChild(
    "frontend",
    IS_WINDOWS ? "npm.cmd" : "npm",
    [
      "run",
      "dev",
      "--workspace",
      "frontend",
      "--",
      "--port",
      String(FRONTEND_PORT),
      "--strictPort",
    ],
    { ACCOUNTABLE_API_URL: `http://127.0.0.1:${BACKEND_PORT}` },
  );
}

function printSignIn() {
  console.log(`\nAccountable on http://localhost:${FRONTEND_PORT}`);
  console.log(`Sign in as ${PEOPLE[0].email} with the password ${PASSWORD}\n`);
}

async function main() {
  const stub = await startStub({ port: STUB_PORT });
  console.log(`Auth stand-in on ${stub.url}`);
  const children = [startBackend(stub.url), startFrontend()];
  printSignIn();

  let stopping = false;
  const stopAll = async (exitCode) => {
    if (stopping) return;
    stopping = true;
    children
      .filter((child) => child.exitCode === null)
      .forEach((child) => child.kill());
    await stub.close();
    process.exit(exitCode);
  };

  for (const child of children) {
    child.on("exit", (code) => {
      if (!stopping)
        console.error(`The ${child.name} stopped, so everything is stopping.`);
      stopAll(code ?? 1);
    });
  }
  process.on("SIGINT", () => stopAll(0));
  process.on("SIGTERM", () => stopAll(0));
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
