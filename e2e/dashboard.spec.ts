import { expect, test } from "./fixtures";

test.describe("dashboard", () => {
  test("lands on a live dashboard with figures, charts, follow-ups and recent activity", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(page.getByText("Your sales at a glance.")).toBeVisible();

    for (const label of [
      "Revenue won this month",
      "Deals won this month",
      "Open pipeline",
      "Expected revenue",
    ]) {
      await expect(page.getByText(label, { exact: true })).toBeVisible();
    }
    await expect(page.getByText(/\$\d/).first()).toBeVisible();
    await expect(page.getByText("2 deals closed")).toBeVisible();

    await expect(page.getByRole("heading", { name: "Revenue won" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Deals won" })).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Pipeline by stage" }),
    ).toBeVisible();
    await expect(page.getByText("Last 12 months").first()).toBeVisible();

    const revenueTable = page.getByRole("table", { name: "Revenue won per month" });
    await expect(revenueTable).toBeAttached();
    await expect(revenueTable.locator("tbody tr")).toHaveCount(12);
    const dealsTable = page.getByRole("table", { name: "Deals won per month" });
    await expect(dealsTable.locator("tbody tr")).toHaveCount(12);
    await expect(
      page.getByRole("table", { name: "Open pipeline by stage" }).locator("tbody tr"),
    ).toHaveCount(4);

    await expect(page.getByText(/Revenue won each month totals/)).toBeVisible();
    await expect(page.getByText(/deals won in the last 12 months/)).toBeVisible();

    await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
    await expect(page.getByText("Overdue", { exact: true })).toBeVisible();
    await expect(page.getByText("Next 7 days", { exact: true })).toBeVisible();
    await expect(
      page.getByRole("checkbox", { name: /Mark done:/ }).first(),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Recent activity" }),
    ).toBeVisible();
    await expect(page.getByText(/logged on|added to|moved from/i).first()).toBeVisible();
  });

  test("shows an error panel with a working retry", async ({ page }) => {
    await page.route("**/api/dashboard", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "boom" }),
      }),
    );
    await page.goto("/");
    await expect(page.getByText("Couldn't load the dashboard.")).toBeVisible();
    await page.unroute("**/api/dashboard");
    await page.getByRole("button", { name: "Retry" }).click();
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(page.getByText("Your sales at a glance.")).toBeVisible();
  });

  test("renders the charts and summaries at 1024 px", async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(page.getByText(/Revenue won each month totals/)).toBeVisible();
    await expect(page.getByText(/deals won in the last 12 months/)).toBeVisible();
    await expect(page.getByText(/holds \$/).first()).toBeVisible();
    await expect(page.getByRole("heading", { name: "Follow-ups" })).toBeVisible();
  });
});
