import { expect, test as base } from "@playwright/test";

interface GuardFixtures {
  consoleErrors: string[];
  externalRequests: string[];
}

/**
 * Every test fails on a JavaScript console error or a request that leaves
 * localhost. Chrome's own "Failed to load resource" network line is ignored
 * because some tests deliberately provoke an API failure.
 */
export const test = base.extend<GuardFixtures>({
  consoleErrors: async ({ page }, use) => {
    const errors: string[] = [];
    page.on("console", (message) => {
      if (message.type() !== "error") return;
      const text = message.text();
      if (text.startsWith("Failed to load resource")) return;
      errors.push(text);
    });
    page.on("pageerror", (error) => {
      errors.push(`Page error: ${error.message}`);
    });
    await use(errors);
    expect(errors, `Console errors:\n${errors.join("\n")}`).toEqual([]);
  },
  externalRequests: async ({ context }, use) => {
    const external: string[] = [];
    context.on("request", (request) => {
      const url = new URL(request.url());
      if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return;
      if (["data:", "blob:", "about:"].includes(url.protocol)) return;
      external.push(request.url());
    });
    await use(external);
    expect(
      external,
      `Requests left localhost:\n${external.join("\n")}`,
    ).toEqual([]);
  },
});

export { expect };

export function uniqueName(prefix: string): string {
  return `${prefix} ${Date.now().toString(36)}${Math.floor(Math.random() * 1000)}`;
}

export async function searchTable(
  page: import("@playwright/test").Page,
  placeholder: string,
  text: string,
): Promise<void> {
  const search = page.getByPlaceholder(placeholder);
  await search.fill(text);
  await page.waitForTimeout(400);
}
