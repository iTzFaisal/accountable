import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { chromium, type FullConfig } from "@playwright/test";
import { PASSWORD, PEOPLE } from "./stub/people.mjs";
import { backendEnv, signedInStatePath, testDbPath } from "./testDb";

function seed() {
  fs.mkdirSync(path.dirname(testDbPath), { recursive: true });
  // The servers are already running, so reset the schema in place rather
  // than unlinking a database file an open connection still points at.
  execFileSync("uv", ["run", "--directory", "backend", "python", "-m", "app.seed"], {
    cwd: process.cwd(),
    env: backendEnv(),
    stdio: "inherit",
  });
}

/** Signs the default person in once, through the sign-in screen, for every test to start from. */
async function signInOnce(baseURL: string) {
  const browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage({ baseURL });
  await page.goto("/");
  await page.getByLabel("Email").fill(PEOPLE[0].email);
  await page.getByLabel("Password").fill(PASSWORD);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("navigation", { name: "Main" }).waitFor();
  await page.context().storageState({ path: signedInStatePath });
  await browser.close();
}

export default async function globalSetup(config: FullConfig) {
  seed();
  await signInOnce(String(config.projects[0].use.baseURL));
}
