import { expect, test, uniqueName } from "./fixtures";

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T12:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function longDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${isoDate}T12:00:00Z`)).replace(",", "");
}

test.describe("deals", () => {
  test("adds from the table on New and edits value, probability and date", async ({
    page,
  }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    const tomorrow = addDays(today, 1);
    const name = uniqueName("E2E Deal");

    await page.goto("/deals");
    await expect(page.getByRole("heading", { name: "Deals", exact: true })).toBeVisible();
    await page.getByRole("button", { name: "New deal" }).first().click();
    await expect(page.getByLabel(/^Stage/)).toHaveValue("new");
    await expect(page.getByLabel(/^Probability/)).toHaveValue("10");
    await expect(page.getByLabel(/^Close date/)).toHaveValue(today);

    await page.getByLabel(/^Name/).fill(name);
    await page.getByLabel(/^Organization/).selectOption({ label: "Contoso" });
    await page.getByLabel(/^Value/).fill("24000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();

    await page.getByPlaceholder("Search deals").fill(name);
    await page.waitForTimeout(400);
    const row = page.getByRole("row", { name: new RegExp(name) });
    await expect(row).toContainText("New");
    await expect(row).toContainText("$24,000");

    await row.getByRole("button", { name: `Edit ${name}` }).click();
    await page.getByLabel(/^Value/).fill("12345.67");
    await page.getByLabel(/^Probability/).fill("37");
    await page.getByLabel(/^Close date/).fill(tomorrow);
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Deal updated.")).toBeVisible();
    await expect(row).toContainText("$12,345.67");
    await expect(row).toContainText("37%");

    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByText("$12,345.67").first()).toBeVisible();
    await expect(page.getByText("37%").first()).toBeVisible();
    await expect(page.getByText(longDate(tomorrow))).toBeVisible();
  });

  test("marks a late deal in the table and on its detail page", async ({ page }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    await page.goto("/deals");
    await page.getByPlaceholder("Search deals").fill("Fleet upgrade");
    await page.waitForTimeout(400);
    const row = page.getByRole("row", { name: /Fleet upgrade/ });
    await expect(row.getByText(/\d+ days? late/)).toBeVisible();
    await page.getByRole("link", { name: "Fleet upgrade", exact: true }).click();
    await expect(page.getByText(/\d+ days? late/).first()).toBeVisible();
    await expect(page.getByText(longDate(addDays(today, -3)))).toBeVisible();
    // The seeded late date is relative to the run's today, not a literal.
    await expect(page.getByRole("heading", { name: "Fleet upgrade" })).toBeVisible();
  });

  test("creates in Won, stamps today, promotes the contact and keeps them a customer", async ({
    page,
  }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    const name = uniqueName("E2E Won Deal");

    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).first().click();
    await page.getByLabel(/^Name/).fill(name);
    await page.getByLabel(/^Organization/).selectOption({ label: "Northwind Logistics" });
    await page
      .getByLabel(/^Main contact/)
      .selectOption({ label: "Ava Thompson — Northwind Logistics" });
    await page.getByLabel(/^Stage/).selectOption("won");
    await expect(page.getByLabel(/^Close date/)).toBeDisabled();
    await expect(page.getByLabel(/^Close date/)).toHaveValue(today);
    await expect(page.getByText("The close date will be set to today.")).toBeVisible();
    await page.getByLabel(/^Value/).fill("18000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Ava Thompson is now a customer.")).toBeVisible();

    await page.getByPlaceholder("Search deals").fill(name);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
    await expect(page.getByText(longDate(today))).toBeVisible();

    // Move it back to Proposal; the customer status stays.
    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel(/^Stage/).selectOption("proposal");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Deal updated.")).toBeVisible();

    await page.goto("/contacts");
    await page.getByPlaceholder("Search contacts").fill("Ava Thompson");
    await page.waitForTimeout(400);
    const contactRow = page.getByRole("row", { name: /Ava Thompson/ });
    await expect(contactRow).toContainText("Customer");

    // The stage moves are recorded in the deal timeline.
    await page.goto("/deals");
    await page.getByPlaceholder("Search deals").fill(name);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name, exact: true }).click();
    await expect(page.getByText("Moved from Won to Proposal")).toBeVisible();
  });

  test("deletes a deal and counts its activities", async ({ page }) => {
    const name = uniqueName("E2E Delete Deal");
    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).first().click();
    await page.getByLabel(/^Name/).fill(name);
    await page.getByLabel(/^Organization/).selectOption({ label: "Fabrikam" });
    await page.getByLabel(/^Value/).fill("5000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();

    await page.getByPlaceholder("Search deals").fill(name);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name, exact: true }).click();
    await page.getByRole("button", { name: "Log activity" }).click();
    await page.getByLabel(/^Description/).fill("A note that goes with the deal");
    await page.getByRole("button", { name: "Log activity", exact: true }).last().click();
    await expect(page.getByText("Activity logged.")).toBeVisible();

    await page.getByRole("button", { name: "Delete", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog).toContainText("This deletes 1 activity.");
    await page.getByRole("button", { name: "Delete deal" }).click();
    await expect(page.getByText("Deal deleted.")).toBeVisible();
    await expect(page).toHaveURL(/\/deals$/);
    await page.getByPlaceholder("Search deals").fill(name);
    await page.waitForTimeout(400);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);
  });
});
