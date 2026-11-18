import { expect, test, uniqueName } from "./fixtures";

test.describe("activities", () => {
  test("logs a call with a follow-up, shows it on the dashboard and marks it done", async ({
    page,
  }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    const contactName = uniqueName("E2E Activity Contact");
    const description = uniqueName("Follow up about the pilot");

    await page.goto("/contacts");
    await page.getByRole("button", { name: "New contact" }).first().click();
    await page.getByLabel(/^Name/).fill(contactName);
    await page.getByRole("button", { name: "Create contact" }).click();
    await expect(page.getByText("Contact created.")).toBeVisible();

    await page.getByPlaceholder("Search contacts").fill(contactName);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name: contactName, exact: true }).click();
    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByText("Call", { exact: true }).click();
    await dialog.getByLabel(/^Description/).fill(description);
    await dialog.getByLabel(/^When/).fill(`${today}T09:30`);
    await dialog.getByLabel(/^Follow-up date/).fill(today);
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByText("Activity logged.")).toBeVisible();
    await expect(page.getByText(description)).toBeVisible();

    // The follow-up appears on the dashboard and can be completed there.
    await page.goto("/");
    const upcoming = page.getByRole("region", { name: "Upcoming follow-ups" });
    await expect(upcoming.getByText(description)).toBeVisible();
    const checkbox = page.getByRole("checkbox", { name: `Mark done: ${description}` });
    await checkbox.scrollIntoViewIfNeeded();
    await checkbox.click();
    await expect(page.getByText("Follow-up marked done.")).toBeVisible();
    await expect(upcoming.getByText(description)).toHaveCount(0);
  });

  test("edits and deletes an activity in the timeline", async ({ page }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    const contactName = uniqueName("E2E Edit Contact");
    const description = uniqueName("Original note");

    await page.goto("/contacts");
    await page.getByRole("button", { name: "New contact" }).first().click();
    await page.getByLabel(/^Name/).fill(contactName);
    await page.getByRole("button", { name: "Create contact" }).click();
    await expect(page.getByText("Contact created.")).toBeVisible();
    await page.getByPlaceholder("Search contacts").fill(contactName);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name: contactName, exact: true }).click();

    await page.getByRole("button", { name: "Log activity" }).click();
    let dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Description/).fill(description);
    await dialog.getByLabel(/^When/).fill(`${today}T00:01`);
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByText(description)).toBeVisible();

    await page.getByRole("button", { name: "Activity actions" }).first().click();
    await page.getByRole("menuitem", { name: "Edit" }).click();
    dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Description/).fill("Updated note");
    await dialog.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Activity updated.")).toBeVisible();
    await expect(page.getByText("Updated note")).toBeVisible();
    await expect(page.getByText(description)).toHaveCount(0);

    await page.getByRole("button", { name: "Activity actions" }).first().click();
    await page.getByRole("menuitem", { name: "Delete" }).click();
    const confirm = page.getByRole("dialog");
    await expect(confirm).toContainText("Delete this activity?");
    await confirm.getByRole("button", { name: "Delete activity" }).click();
    await expect(page.getByText("Activity deleted.")).toBeVisible();
    await expect(page.getByText("Updated note")).toHaveCount(0);
  });

  test("puts a deal's activity and stage change in its timeline by time", async ({
    page,
  }) => {
    const meta = await (await page.request.get("/api/meta")).json();
    const today = meta.today as string;
    const dealName = uniqueName("E2E Timeline Deal");

    await page.goto("/deals");
    await page.getByRole("button", { name: "New deal" }).first().click();
    await page.getByLabel(/^Name/).fill(dealName);
    await page.getByLabel(/^Organization/).selectOption({ label: "Contoso" });
    await page.getByLabel(/^Value/).fill("22000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();

    await page.getByPlaceholder("Search deals").fill(dealName);
    await page.waitForTimeout(400);
    await page.getByRole("link", { name: dealName, exact: true }).click();

    await page.getByRole("button", { name: "Log activity" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel(/^Description/).fill("Earlier deal note");
    await dialog.getByLabel(/^When/).fill(`${today}T00:01`);
    await dialog.getByRole("button", { name: "Log activity" }).click();
    await expect(page.getByText("Activity logged.")).toBeVisible();

    await page.getByRole("button", { name: "Edit" }).click();
    await page.getByLabel(/^Stage/).selectOption("qualified");
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText("Deal updated.")).toBeVisible();

    const items = page.locator("ol > li");
    await expect(items.filter({ hasText: "Moved from New to Qualified" })).toBeVisible();
    await expect(items.filter({ hasText: "Earlier deal note" })).toBeVisible();
    const texts = await items.allTextContents();
    const stageIndex = texts.findIndex((text) => text.includes("Moved from New to Qualified"));
    const noteIndex = texts.findIndex((text) => text.includes("Earlier deal note"));
    expect(stageIndex).toBeGreaterThanOrEqual(0);
    expect(noteIndex).toBeGreaterThan(stageIndex);
  });
});
