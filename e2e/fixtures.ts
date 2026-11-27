import { expect, test as base, type BrowserContext, type Page } from "@playwright/test";
import { PASSWORD } from "./stub/people.mjs";

interface GuardFixtures {
  consoleErrors: string[];
  externalRequests: string[];
  /** A fresh page in its own browser context, signed out. */
  signedOutPage: Page;
}

export interface Person {
  id: string;
  email: string;
}

const LOOPBACK = ["localhost", "127.0.0.1", "[::1]"];

/**
 * Chrome's own "Failed to load resource" line is ignored: some tests provoke
 * an API failure on purpose, and a rejected sign-in is reported that way.
 */
function watchConsole(page: Page, errors: string[]) {
  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    if (text.startsWith("Failed to load resource")) return;
    errors.push(text);
  });
  page.on("pageerror", (error) => {
    errors.push(`Page error: ${error.message}`);
  });
}

function watchRequests(context: BrowserContext, external: string[]) {
  context.on("request", (request) => {
    const url = new URL(request.url());
    if (LOOPBACK.includes(url.hostname)) return;
    if (["data:", "blob:", "about:"].includes(url.protocol)) return;
    external.push(request.url());
  });
}

/**
 * Every test starts signed in as the first person in `stub/people.mjs`, and
 * fails on a console error or a request that leaves this computer.
 */
export const test = base.extend<GuardFixtures>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      watchConsole(page, errors);
      await use(errors);
      expect(errors, `Console errors:\n${errors.join("\n")}`).toEqual([]);
    },
    { auto: true },
  ],
  externalRequests: [
    async ({ context }, use) => {
      const external: string[] = [];
      watchRequests(context, external);
      await use(external);
      expect(external, `Requests left this computer:\n${external.join("\n")}`).toEqual([]);
    },
    { auto: true },
  ],
  signedOutPage: async ({ browser, baseURL }, use) => {
    const context = await browser.newContext({
      baseURL,
      storageState: { cookies: [], origins: [] },
    });
    const errors: string[] = [];
    const external: string[] = [];
    watchRequests(context, external);
    const page = await context.newPage();
    watchConsole(page, errors);
    await use(page);
    await context.close();
    expect(errors, `Console errors:\n${errors.join("\n")}`).toEqual([]);
    expect(external, `Requests left this computer:\n${external.join("\n")}`).toEqual([]);
  },
});

export { expect };

/** Signs a page in through the sign-in screen it is showing. */
export async function signInAs(page: Page, person: Person, password = PASSWORD): Promise<void> {
  await page.getByLabel("Email").fill(person.email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
}

// supabase-js names its storage after the first label of the project's host.
export const SESSION_KEY = "sb-127-auth-token";

/** The access token the page's browser holds, as supabase-js stored it. */
async function accessToken(page: Page): Promise<string> {
  const state = await page.context().storageState();
  const stored = state.origins
    .flatMap((origin) => origin.localStorage)
    .find((item) => item.name === SESSION_KEY);
  if (!stored) throw new Error("This page is not signed in.");
  return (JSON.parse(stored.value) as { access_token: string }).access_token;
}

/** A GET to the API as the page's signed-in person, in the browser's timezone. */
export async function apiGet<T>(page: Page, path: string): Promise<T> {
  const timezone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const response = await page.request.get(`/api${path}`, {
    headers: { Authorization: `Bearer ${await accessToken(page)}`, "X-Timezone": timezone },
  });
  expect(response.status(), `GET /api${path}`).toBe(200);
  return (await response.json()) as T;
}

export function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

export async function searchTable(page: Page, placeholder: string, text: string): Promise<void> {
  const search = page.getByPlaceholder(placeholder);
  await search.fill(text);
  await page.waitForTimeout(400);
}
