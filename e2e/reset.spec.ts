import { execFileSync } from "node:child_process";
import { expect, test, uniqueName } from "./fixtures";
import { testDbPath } from "./testDb";

test.describe("reset", () => {
  test("the seed command restores the sample data without the network", async ({
    page,
  }) => {
    const name = uniqueName("Temporary Reset Org");
    await page.goto("/organizations");
    await expect(page.getByText("Showing")).toContainText("of 20");

    await page.getByRole("button", { name: "New organization" }).first().click();
    await page.getByLabel(/^Name/).fill(name);
    await page.getByRole("button", { name: "Create organization" }).click();
    await expect(page.getByText("Organization created.")).toBeVisible();
    await expect(page.getByText("Showing")).toContainText("of 21");

    const npm = process.platform === "win32" ? "npm.cmd" : "npm";
    execFileSync(npm, ["run", "seed"], {
      cwd: process.cwd(),
      env: { ...process.env, ACCOUNTABLE_DB_PATH: testDbPath },
      stdio: "pipe",
    });

    await page.reload();
    await expect(page.getByText("Showing")).toContainText("of 20");
    await page.getByPlaceholder("Search organizations").fill(name);
    await page.waitForTimeout(400);
    await expect(page.getByRole("row", { name: new RegExp(name) })).toHaveCount(0);

    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Dashboard", exact: true })).toBeVisible();
    await expect(page.getByText("Your sales at a glance.")).toBeVisible();
    await expect(page.getByText("2 deals closed")).toBeVisible();
  });
});
