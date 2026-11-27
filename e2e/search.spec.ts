import type { Page } from "@playwright/test";
import { expect, test } from "./fixtures";

// Sample records no other spec renames or deletes, each searched by part of
// its name in another case.
const RECORDS = [
  {
    group: "Organizations",
    text: "FOURTH cof",
    name: "Fourth Coffee",
    path: /\/organizations\/\d+$/,
  },
  {
    group: "Contacts",
    text: "zARA K",
    name: "Zara Khan",
    path: /\/contacts\/\d+$/,
  },
  {
    group: "Deals",
    text: "route PLAN",
    name: "Route planning",
    path: /\/deals\/\d+$/,
  },
];

function searchBox(page: Page) {
  return page.getByRole("combobox", { name: "Search all records" });
}

function result(page: Page, group: string, name: string) {
  return page
    .getByRole("listbox", { name: "Search results" })
    .getByRole("group", { name: group })
    .getByRole("option", { name: new RegExp(`^${name}`) });
}

async function expectRecordPage(page: Page, record: (typeof RECORDS)[number]) {
  await expect(page).toHaveURL(record.path);
  await expect(
    page.getByRole("heading", { name: record.name, level: 1 }),
  ).toBeVisible();
  await expect(searchBox(page)).toHaveValue("");
  await expect(
    page.getByRole("listbox", { name: "Search results" }),
  ).toHaveCount(0);
}

test.describe("search all records", () => {
  test("finds an organization, a contact and a deal by mouse and opens each", async ({
    page,
  }) => {
    await page.goto("/");
    for (const record of RECORDS) {
      await searchBox(page).click();
      await searchBox(page).fill(record.text);
      const option = result(page, record.group, record.name);
      await expect(option).toBeVisible();
      await expect(
        page.getByRole("status").filter({ hasText: /\d+ results?/ }),
      ).toHaveCount(1);
      await option.click();
      await expectRecordPage(page, record);
    }
  });

  test("works by keyboard alone", async ({ page }) => {
    await page.goto("/");
    // The app renders once the saved session has been read.
    await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    // Skip link, wordmark and the five sections come first.
    for (let step = 0; step < 8; step += 1) await page.keyboard.press("Tab");
    await expect(searchBox(page)).toBeFocused();

    for (const record of RECORDS) {
      await page.keyboard.type(record.text);
      const option = result(page, record.group, record.name);
      await expect(option).toBeVisible();
      // Each text matches only its own record, so the first row is the one.
      await page.keyboard.press("ArrowDown");
      await expect(option).toHaveAttribute("aria-selected", "true");
      await page.keyboard.press("Enter");
      await expectRecordPage(page, record);
      await expect(searchBox(page)).toBeFocused();
    }

    await page.keyboard.type("fourth");
    await expect(result(page, "Organizations", "Fourth Coffee")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("listbox", { name: "Search results" }),
    ).toHaveCount(0);
    await expect(searchBox(page)).toHaveValue("fourth");
    await page.keyboard.press("Escape");
    await expect(searchBox(page)).toHaveValue("");
  });

  test("Show all opens the section's table with the same search", async ({
    page,
  }) => {
    await page.goto("/");
    await searchBox(page).fill("a");
    const showAll = page
      .getByRole("group", { name: "Contacts" })
      .getByRole("option", { name: "Show all in Contacts" });
    await expect(showAll).toBeVisible();
    await showAll.click();

    await expect(page).toHaveURL(/\/contacts\?q=a$/);
    await expect(
      page.getByRole("heading", { name: "Contacts", exact: true }),
    ).toBeVisible();
    await expect(page.getByPlaceholder("Search contacts")).toHaveValue("a");
    await expect(page.getByRole("row").nth(1)).toBeVisible();
  });
});
