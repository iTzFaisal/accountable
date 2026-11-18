import { expect, test, uniqueName } from "./fixtures";

test.describe("organizations", () => {
  test("creates, searches, edits, reloads and deletes an organization", async ({
    page,
  }) => {
    const name = uniqueName("E2E Company");
    await page.goto("/organizations");
    await expect(page.getByRole("heading", { name: "Organizations", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "New organization" }).first().click();
    await page.getByLabel("Name").fill(name);
    await page.getByLabel("Website").fill("e2e-company.example");
    await page.getByLabel("Industry").fill("Testing");
    await page.getByLabel("Notes").fill("Created by the browser test.");
    await page.getByRole("button", { name: "Create organization" }).click();
    await expect(page.getByText("Organization created.")).toBeVisible();

    await page.getByPlaceholder("Search organizations").fill(name);
    await page.waitForTimeout(400);
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(row).toContainText("Testing");
    await expect(row).toContainText("e2e-company.example");

    await row.getByRole("button", { name: `Edit ${name}` }).click();
    await page.getByLabel("Industry").fill("Quality assurance");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Organization updated.")).toBeVisible();
    await expect(row).toContainText("Quality assurance");

    await page.reload();
    await page.getByPlaceholder("Search organizations").fill(name);
    await page.waitForTimeout(400);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toContainText(
      "Quality assurance",
    );

    await page
      .getByRole("row", { name: new RegExp(name) })
      .getByRole("button", { name: `Delete ${name}` })
      .click();
    await expect(page.getByRole("dialog")).toContainText(
      "This deletes this organization.",
    );
    await page.getByRole("button", { name: "Delete organization" }).click();
    await expect(page.getByText("Organization deleted.")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);
  });

  test("sorts, pages, and clamps the page after a delete", async ({ page }) => {
    const name = uniqueName("Zzz Last Company");
    await page.goto("/organizations");
    await expect(page.getByText("Showing").first()).toContainText("of 20");

    const nameHeading = page.getByRole("button", { name: /^Name/ });
    await nameHeading.click();
    await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    await expect(page.getByRole("row").nth(1)).toContainText("Woodgrove Bank");
    await nameHeading.click();
    await expect(page.getByRole("columnheader", { name: /Name/ })).toHaveAttribute(
      "aria-sort",
      "ascending",
    );
    await expect(page.getByRole("row").nth(1)).toContainText("Adatum");

    await page.getByRole("button", { name: "New organization" }).first().click();
    await page.getByLabel("Name").fill(name);
    await page.getByRole("button", { name: "Create organization" }).click();
    await expect(page.getByText("Organization created.")).toBeVisible();

    await expect(page.getByText("Page 1 of 2")).toBeVisible();
    await page.getByRole("button", { name: "Next" }).click();
    await expect(page.getByText("Page 2 of 2")).toBeVisible();
    await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();

    await page
      .getByRole("row", { name: new RegExp(name) })
      .getByRole("button", { name: `Delete ${name}` })
      .click();
    await page.getByRole("button", { name: "Delete organization" }).click();
    await expect(page.getByText("Organization deleted.")).toBeVisible();
    await expect(page.getByText("Page 1 of 1")).toBeVisible();
    await expect(page.getByText("Showing")).toContainText("of 20");
  });

  test("previews an organization's cascade, including external unlinked deals", async ({
    page,
  }) => {
    await page.goto("/organizations");
    await search(page, "Litware");
    await page.getByRole("link", { name: "Litware", exact: true }).click();
    await expect(page.getByRole("heading", { name: "Litware" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Details", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Delete" }).click();

    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("Delete organization?");
    await expect(dialog).toContainText(
      /This deletes 2 contacts, 2 deals and \d+ activit(y|ies)/,
    );
    await expect(dialog).toContainText(
      "leaves 1 deal without a main contact: Supplier portal",
    );

    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("heading", { name: "Litware" })).toBeVisible();
    await page.goto("/organizations");
    await search(page, "Litware");
    await expect(page.getByRole("link", { name: "Litware", exact: true })).toBeVisible();
  });
});

async function search(
  page: import("@playwright/test").Page,
  text: string,
): Promise<void> {
  await page.getByPlaceholder("Search organizations").fill(text);
  await page.waitForTimeout(400);
}
