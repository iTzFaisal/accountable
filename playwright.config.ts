import { defineConfig } from "@playwright/test";
import { API_PORT, STUB_PORT, STUB_URL, WEB_PORT, backendEnv, signedInStatePath } from "./e2e/testDb";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  globalSetup: "./e2e/global-setup.ts",
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1280, height: 900 },
    storageState: signedInStatePath,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      // The stand-in for Supabase Auth: the app signs in against it, never Supabase.
      command: `node e2e/stub/server.mjs --port ${STUB_PORT}`,
      url: `${STUB_URL}/auth/v1/.well-known/jwks.json`,
      timeout: 30_000,
      reuseExistingServer: false,
    },
    {
      command: `uv run --directory backend uvicorn app.main:local_app --factory --host 127.0.0.1 --port ${API_PORT}`,
      // /healthz answers without sign-in; every /api route now refuses without it.
      url: `http://127.0.0.1:${API_PORT}/healthz`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: backendEnv(),
    },
    {
      command: `npm run dev --workspace frontend -- --port ${WEB_PORT} --strictPort`,
      url: `http://localhost:${WEB_PORT}`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: {
        ...process.env,
        ACCOUNTABLE_API_URL: `http://127.0.0.1:${API_PORT}`,
      } as Record<string, string>,
    },
  ],
});
