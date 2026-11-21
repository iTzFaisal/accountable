import { expect, test, uniqueName } from "./fixtures";

test.describe("contacts", () => {
  test("creates without an organization, filters, edits and searches", async ({
    page,
  }) => {
    const name = uniqueName("E2E Contact");
    await page.goto("/contacts");
    await expect(page.getByRole("heading", { name: "Contacts", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "New contact" }).first().click();
    await page.getByLabel(/^Name/).fill(name);
    await page.getByLabel(/^Email/).fill("e2e.contact@example.com");
    await page.getByLabel(/^Phone/).fill("+1 555 0199");
    await page.getByLabel(/^Job title/).fill("Researcher");
    await expect(page.getByLabel(/^Organization/)).toHaveValue("");
    await expect(page.getByLabel(/^Status/)).toHaveValue("lead");
    await page.getByRole("button", { name: "Create contact" }).click();
    await expect(page.getByText("Contact created.")).toBeVisible();

    await page.getByPlaceholder("Search contacts").fill(name);
    await page.waitForTimeout(400);
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toBeVisible();
    await expect(row).toContainText("No organization");
    await expect(row).toContainText("Lead");

    await row.getByRole("button", { name: `Edit ${name}` }).click();
    await page.getByLabel(/^Status/).selectOption("qualified");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Contact updated.")).toBeVisible();
    await expect(row).toContainText("Qualified");

    await page.getByRole("button", { name: "Qualified", exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toBeVisible();

    await page.getByRole("button", { name: "Customer", exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);
    await expect(page.getByText("No contacts match your filters.")).toBeVisible();
    await page.getByRole("button", { name: "Clear filters" }).click();
    await page.waitForTimeout(400);
    await expect(page.getByText("No contacts match your filters.")).toHaveCount(0);
  });

  test("keeps a timeline private and leaves a deal unlinked on delete", async ({
    page,
  }) => {
    const name = uniqueName("E2E Timeline Contact");
    const dealName = uniqueName("E2E Linked Deal");
    await page.goto("/contacts");

    await page.getByRole("button", { name: "New contact" }).first().click();
    await page.getByLabel(/^Name/).fill(name);
    await page.getByRole("button", { name: "Create contact" }).click();
    await expect(page.getByText("Contact created.")).toBeVisible();

    await page.getByPlaceholder("Search contacts").fill(name);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();

    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel(/^Description/).fill("Private history for this contact");
    await page.getByRole("button", { name: "Log activity", exact: true }).last().click();
    await expect(page.getByText("Activity logged.")).toBeVisible();
    await expect(page.getByText("Private history for this contact")).toBeVisible();

    // Another contact's timeline does not show it.
    await page.goto("/contacts");
    await page.getByPlaceholder("Search contacts").fill("Marcus Lee");
    await page.waitForTimeout(400);
    await page.getByRole("link", { name: "Marcus Lee", exact: true }).click();
    await expect(page.getByText("Private history for this contact")).toHaveCount(0);

    // Create a deal with the contact as main contact.
    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).first().click();
    await page.getByLabel(/^Name/).fill(dealName);
    await page.getByLabel(/^Organization/).selectOption({ label: "Contoso" });
    await page.getByLabel(/^Main contact/).selectOption({ label: name });
    await page.getByLabel(/^Value/).fill("15000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();

    // Delete the contact; the deal stays with no main contact.
    await page.goto("/contacts");
    await page.getByPlaceholder("Search contacts").fill(name);
    await page.waitForTimeout(400);
    await page
      .getByRole("row", { name: new RegExp(name) })
      .getByRole("button", { name: `Delete ${name}` })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("This deletes 1 activity.");
    await expect(dialog).toContainText(
      `It also leaves 1 deal without a main contact: ${dealName}`,
    );
    await page.getByRole("button", { name: "Delete contact" }).click();
    await expect(page.getByText("Contact deleted.")).toBeVisible();

    await page.goto("/deals");
    await page.getByPlaceholder("Search deals").fill(dealName);
    await page.waitForTimeout(400);
    const dealRow = page.getByRole("row", { name: new RegExp(dealName) });
    await expect(dealRow).toBeVisible();
    await expect(dealRow).toContainText("—");
    await page.getByRole("link", { name: dealName, exact: true }).click();
    await expect(page.getByText("No main contact")).toBeVisible();
  });
});
