import { defineConfig } from "@playwright/test";
import { testDbPath } from "./e2e/testDb";

const API_PORT = 8001;
const WEB_PORT = 5174;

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
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command: `uv run --directory backend uvicorn app.main:app --host 127.0.0.1 --port ${API_PORT}`,
      url: `http://127.0.0.1:${API_PORT}/api/meta`,
      timeout: 120_000,
      reuseExistingServer: false,
      env: { ...process.env, ACCOUNTABLE_DB_PATH: testDbPath } as Record<string, string>,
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
