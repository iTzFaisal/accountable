import { expect, test } from "./fixtures";

async function outlineIsVisible(page: import("@playwright/test").Page) {
  return page.evaluate(() => {
    const element = document.activeElement as HTMLElement | null;
    if (!element) return false;
    const style = getComputedStyle(element);
    return style.outlineStyle !== "none" && style.outlineWidth !== "0px";
  });
}

test.describe("keyboard", () => {
  test("the skip link is first, works, and focus stays visible", async ({ page }) => {
    await page.goto("/");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    await expect(skip).toBeVisible();
    expect(await outlineIsVisible(page)).toBe(true);

    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main-content/);
    await expect(page.locator("#main-content")).toBeFocused();

    await page.goto("/");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    const wordmark = page.getByRole("link", { name: "Accountable." });
    await expect(wordmark).toBeFocused();
    expect(await outlineIsVisible(page)).toBe(true);
    await page.keyboard.press("Tab");
    const dashboard = page.getByRole("link", { name: "Dashboard", exact: true });
    await expect(dashboard).toBeFocused();
    expect(await outlineIsVisible(page)).toBe(true);
  });

  test("sortable headings and row actions have accessible names", async ({ page }) => {
    await page.goto("/organizations");
    const nameHeading = page.getByRole("button", { name: /^Name/ });
    await nameHeading.focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );

    const editButtons = page.getByRole("button", { name: /^Edit / });
    const deleteButtons = page.getByRole("button", { name: /^Delete / });
    expect(await editButtons.count()).toBeGreaterThan(0);
    expect(await deleteButtons.count()).toBeGreaterThan(0);
    await expect(editButtons.first()).toHaveAccessibleName(/^Edit /);
  });

  test("opens a dialog, submits with the keyboard and closes with Escape", async ({
    page,
  }) => {
    await page.goto("/organizations");
    const trigger = page.getByRole("button", { name: "New organization" }).first();
    await trigger.focus();
    await page.keyboard.press("Enter");

    const dialog = page.getByRole("dialog", { name: "New organization" });
    await expect(dialog).toBeVisible();
    const name = page.getByLabel(/^Name/);
    await expect(name).toBeFocused();
    expect(await outlineIsVisible(page)).toBe(true);

    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await page.getByLabel(/^Name/).fill("Keyboard Created Company");
    await page.keyboard.press("Enter");
    await expect(page.getByText("Organization created.")).toBeVisible();
    await expect(dialog).toHaveCount(0);

    // Clean up the record created by the keyboard test.
    await page.getByPlaceholder("Search organizations").fill("Keyboard Created Company");
    await page.waitForTimeout(400);
    await page
      .getByRole("row", { name: /Keyboard Created Company/ })
      .getByRole("button", { name: "Delete Keyboard Created Company" })
      .click();
    await page.getByRole("button", { name: "Delete organization" }).click();
    await expect(page.getByText("Organization deleted.")).toBeVisible();
  });

  test("tabs to the theme toggle, sees focus, and switches with the keyboard", async ({
    page,
  }) => {
    await page.goto("/organizations");
    await page.getByRole("button", { name: "New organization" }).first().focus();
    await page.keyboard.press("Tab");
    const toggle = page.getByRole("button", { name: "Switch to dark mode" });
    await expect(toggle).toBeFocused();
    expect(await outlineIsVisible(page)).toBe(true);

    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeFocused();

    await page.keyboard.press("Enter");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("button", { name: "Switch to dark mode" })).toBeFocused();
  });

  test("moves a pipeline card from the keyboard menu and announces it", async ({
    page,
  }) => {
    await page.goto("/pipeline");
    const card = page.locator("article").filter({ hasText: "Route planning" }).first();
    await card.getByRole("button", { name: "Actions for Route planning" }).focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Move down" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByTestId("pipeline-announcer")).toContainText(
      /Route planning moved to New, position \d+ of \d+\./,
    );
  });
});
