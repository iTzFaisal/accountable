import { expect, test } from "./fixtures";

async function background(page: import("@playwright/test").Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
}

async function bodyBackground(page: import("@playwright/test").Page) {
  return background(page, "body");
}

async function gridStroke(page: import("@playwright/test").Page) {
  return page
    .locator(".recharts-cartesian-grid line")
    .first()
    .evaluate((element) => getComputedStyle(element).stroke);
}

test("starts light, follows the toggle, and remembers the choice", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect.poll(() => bodyBackground(page)).toBe("rgb(240, 244, 245)");
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe("light");
  await expect.poll(() => background(page, ".panel")).toBe("rgb(255, 255, 255)");

  await page.getByRole("button", { name: "Switch to dark mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  await expect.poll(() => bodyBackground(page)).toBe("rgb(4, 35, 46)");
  await expect
    .poll(() => page.evaluate(() => getComputedStyle(document.documentElement).colorScheme))
    .toBe("dark");
  await expect.poll(() => background(page, ".panel")).toBe("rgb(0, 0, 0)");
  await expect.poll(() => gridStroke(page)).toBe("rgb(30, 46, 53)");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Organizations" })
    .click();
  await expect(page.getByRole("heading", { name: "Organizations", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "New organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() => dialog.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe("rgb(22, 65, 78)");

  await page.route("**/api/organizations", async (route) => {
    if (route.request().method() !== "POST") {
      await route.continue();
      return;
    }
    await route.fulfill({
      status: 500,
      contentType: "application/json",
      body: JSON.stringify({ detail: "The save failed." }),
    });
  });
  await page.getByLabel(/^Name/).fill("Dark mode failure");
  await page.getByRole("button", { name: "Create organization" }).click();
  const toast = page.locator("[data-sonner-toast]").first();
  await expect(toast).toBeVisible();
  await expect
    .poll(() => toast.evaluate((element) => getComputedStyle(element).backgroundColor))
    .toBe("rgb(22, 65, 78)");

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => bodyBackground(page)).toBe("rgb(4, 35, 46)");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Pipeline" })
    .click();
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect.poll(() => background(page, "article")).toBe("rgb(0, 0, 0)");

  await page.getByRole("button", { name: "Switch to light mode" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect.poll(() => background(page, "article")).toBe("rgb(255, 255, 255)");

  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Dashboard" })
    .click();
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect.poll(() => background(page, ".panel")).toBe("rgb(255, 255, 255)");
});

test("the toggle is on every page", async ({ page }) => {
  for (const path of ["/", "/organizations", "/contacts", "/deals", "/pipeline"]) {
    await page.goto(path);
    await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeVisible();
  }

  await page.goto("/does-not-exist");
  const toggle = page.getByRole("button", { name: "Switch to dark mode" });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();

  for (const path of [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    "/does-not-exist",
  ]) {
    await page.goto(path);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();
  }
});

test("a saved dark choice is applied before the first paint", async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem("accountable-theme", "dark"));
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute("content", /#04232e/i);
});
