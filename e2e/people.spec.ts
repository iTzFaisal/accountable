import type { Page } from "@playwright/test";
import { expect, signInAs, test, uniqueName } from "./fixtures";
import { PEOPLE } from "./stub/people.mjs";

/** The value next to the "Added by" term at the end of a record's details. */
function addedBy(page: Page) {
  return page
    .getByText("Added by", { exact: true })
    .locator("xpath=following-sibling::dd[1]");
}

function path(page: Page): string {
  return new URL(page.url()).pathname;
}

async function openFromTable(
  page: Page,
  placeholder: string,
  name: string,
): Promise<void> {
  await page.getByPlaceholder(placeholder).fill(name);
  await page.waitForTimeout(400);
  await page.getByRole("link", { name, exact: true }).click();
  await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
}

test.describe("who added it", () => {
  test("another person sees who added each record and activity", async ({
    page,
    signedOutPage,
  }) => {
    const organizationName = uniqueName("E2E People Company");
    const contactName = uniqueName("E2E People Contact");
    const dealName = uniqueName("E2E People Deal");
    const description = uniqueName("Ana's call about the pilot");

    // Ana, signed in by default, adds an organization, a contact, a deal and an activity.
    await page.goto("/organizations");
    await page
      .getByRole("button", { name: "New organization" })
      .first()
      .click();
    await page.getByLabel("Name").fill(organizationName);
    await page.getByRole("button", { name: "Create organization" }).click();
    await expect(page.getByText("Organization created.")).toBeVisible();
    await openFromTable(page, "Search organizations", organizationName);
    await expect(addedBy(page)).toHaveText("Ana Rivers");
    const organizationPath = path(page);

    await page.goto("/contacts");
    await page.getByRole("button", { name: "New contact" }).first().click();
    await page.getByLabel(/^Name/).fill(contactName);
    await page.getByRole("button", { name: "Create contact" }).click();
    await expect(page.getByText("Contact created.")).toBeVisible();
    await openFromTable(page, "Search contacts", contactName);
    const contactPath = path(page);

    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).first().click();
    await page.getByLabel(/^Name/).fill(dealName);
    await page
      .getByLabel(/^Organization/)
      .selectOption({ label: organizationName });
    await page.getByLabel(/^Value/).fill("18000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();
    await openFromTable(page, "Search deals", dealName);
    const dealPath = path(page);

    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Call", { exact: true }).click();
    await dialog.getByLabel(/^Description/).fill(description);
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByText("Activity logged.")).toBeVisible();

    // Ben signs in on his own and sees Ana's name on each of them.
    const ben = signedOutPage;
    await ben.goto(organizationPath);
    await signInAs(ben, PEOPLE[1]);
    await expect(
      ben.getByRole("heading", { name: organizationName, exact: true }),
    ).toBeVisible();
    await expect(addedBy(ben)).toHaveText("Ana Rivers");

    await ben.goto(contactPath);
    await expect(
      ben.getByRole("heading", { name: contactName, exact: true }),
    ).toBeVisible();
    await expect(addedBy(ben)).toHaveText("Ana Rivers");

    await ben.goto(dealPath);
    await expect(
      ben.getByRole("heading", { name: dealName, exact: true }),
    ).toBeVisible();
    await expect(addedBy(ben)).toHaveText("Ana Rivers");
    const activity = ben.locator("ol > li").filter({ hasText: description });
    await expect(activity).toContainText("Added by Ana Rivers");
  });

  test("sample records and activities show Sample data", async ({ page }) => {
    await page.goto("/organizations");
    await openFromTable(page, "Search organizations", "Northwind Logistics");
    await expect(addedBy(page)).toHaveText("Sample data");

    // Jade Nguyen has three sample activities in her timeline.
    await page.goto("/contacts");
    await openFromTable(page, "Search contacts", "Jade Nguyen");
    await expect(addedBy(page)).toHaveText("Sample data");
    const activities = page
      .locator("ol > li")
      .filter({ has: page.getByRole("button", { name: "Activity actions" }) });
    await expect(activities.first()).toContainText("Added by Sample data");
    await expect(
      activities.filter({ hasText: "Added by Sample data" }),
    ).toHaveCount(await activities.count());
  });
});
