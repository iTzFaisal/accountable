import type { Page } from "@playwright/test";
import { PEOPLE } from "./stub/people.mjs";
import { expect, signInAs, test } from "./fixtures";

const LIGHT_PAGE = "rgb(240, 244, 245)";
const DARK_PAGE = "rgb(4, 35, 46)";
const LIGHT_SURFACE = "rgb(255, 255, 255)";
const DARK_SURFACE = "rgb(0, 0, 0)";
const DARK_RAISED = "rgb(22, 65, 78)";

async function background(page: Page, selector: string) {
  return page
    .locator(selector)
    .first()
    .evaluate((element) => getComputedStyle(element).backgroundColor);
}

async function gridStroke(page: Page) {
  return page
    .locator(".recharts-cartesian-grid line")
    .first()
    .evaluate((element) => getComputedStyle(element).stroke);
}

async function colorScheme(page: Page) {
  return page.evaluate(
    () => getComputedStyle(document.documentElement).colorScheme,
  );
}

/** Opens the user menu, chooses a theme, checks the menu stays open, then closes it. */
async function chooseTheme(page: Page, label: "Light" | "Dark" | "System") {
  await page.getByRole("button", { name: /^User menu, / }).click();
  const item = page.getByRole("menuitemradio", { name: label });
  await item.click();
  await expect(item).toHaveAttribute("aria-checked", "true");
  await expect(page.getByRole("menu")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("menu")).toHaveCount(0);
}

async function expectMode(page: Page, mode: "light" | "dark") {
  await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
  await expect
    .poll(() => background(page, "body"))
    .toBe(mode === "dark" ? DARK_PAGE : LIGHT_PAGE);
  await expect.poll(() => colorScheme(page)).toBe(mode);
}

async function openSection(page: Page, name: string) {
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name })
    .click();
}

test("Dark from the user menu covers panels, charts, a dialog and a toast, and lasts", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expectMode(page, "light");
  await expect.poll(() => background(page, ".panel")).toBe(LIGHT_SURFACE);

  await chooseTheme(page, "Dark");
  await expectMode(page, "dark");
  await expect.poll(() => background(page, ".panel")).toBe(DARK_SURFACE);
  await expect.poll(() => gridStroke(page)).toBe("rgb(30, 46, 53)");

  await openSection(page, "Organizations");
  await expect(
    page.getByRole("heading", { name: "Organizations", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "New organization" }).first().click();
  const dialog = page.getByRole("dialog", { name: "New organization" });
  await expect(dialog).toBeVisible();
  await expect
    .poll(() =>
      dialog.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(DARK_RAISED);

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
    .poll(() =>
      toast.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(DARK_RAISED);

  await page.reload();
  await expectMode(page, "dark");

  await openSection(page, "Pipeline");
  await expect(page.getByRole("heading", { name: "Pipeline" })).toBeVisible();
  await expectMode(page, "dark");
  await expect.poll(() => background(page, "article")).toBe(DARK_SURFACE);

  await chooseTheme(page, "Light");
  await expectMode(page, "light");
  await expect.poll(() => background(page, "article")).toBe(LIGHT_SURFACE);

  await openSection(page, "Dashboard");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expect.poll(() => background(page, ".panel")).toBe(LIGHT_SURFACE);
});

test("the user menu is on every page, including not found", async ({
  page,
}) => {
  for (const path of [
    "/",
    "/organizations",
    "/contacts",
    "/deals",
    "/pipeline",
    "/nowhere",
  ]) {
    await page.goto(path);
    await expect(
      page.getByRole("button", { name: "User menu, Ana Rivers" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Switch to (dark|light) mode/ }),
    ).toHaveCount(0);
  }
  await chooseTheme(page, "Dark");
  await expectMode(page, "dark");
  await expect(page.getByText("This page does not exist.")).toBeVisible();
});

// Signs out a person of its own, so the default signed-in session stays good.
test("the choice survives signing out, and the sign-in screen follows it", async ({
  signedOutPage: page,
}) => {
  await page.goto("/");
  await signInAs(page, PEOPLE[2]);
  await chooseTheme(page, "Dark");

  await page.getByRole("button", { name: /^User menu, / }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  const form = page.getByRole("form", { name: "Sign in" });
  await expect(form).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect
    .poll(() =>
      form.evaluate((element) => getComputedStyle(element).backgroundColor),
    )
    .toBe(DARK_SURFACE);

  await page.reload();
  await expect(form).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("System follows the device while open and after a reload", async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  // Light stays the default until System is chosen.
  await expectMode(page, "light");

  await chooseTheme(page, "System");
  await expectMode(page, "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expectMode(page, "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expectMode(page, "dark");

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");

  await page.emulateMedia({ colorScheme: "light" });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await expectMode(page, "light");
});

test("a saved dark choice is applied before the first paint", async ({
  page,
}) => {
  await page.addInitScript(() =>
    window.localStorage.setItem("accountable-theme", "dark"),
  );
  await page.goto("/", { waitUntil: "domcontentloaded" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
    "content",
    /#04232e/i,
  );
});
