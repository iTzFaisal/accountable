import { expect, test, uniqueName, type Page } from "./fixtures";

function column(page: Page, name: string) {
  return page.getByRole("region", { name: `${name} column` });
}

function card(page: Page, name: string) {
  return page.locator("article").filter({ hasText: name }).first();
}

async function dragCard(page: Page, sourceName: string, target: ReturnType<typeof column>) {
  const source = card(page, sourceName);
  await source.scrollIntoViewIfNeeded();
  await target.scrollIntoViewIfNeeded();
  const sourceBox = await source.boundingBox();
  const targetBox = await target.boundingBox();
  if (!sourceBox || !targetBox) throw new Error("Card or target is not visible");
  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2,
    sourceBox.y + 22,
  );
  await page.mouse.down();
  await page.mouse.move(
    sourceBox.x + sourceBox.width / 2,
    sourceBox.y + 30,
    { steps: 4 },
  );
  await page.mouse.move(
    targetBox.x + targetBox.width / 2,
    targetBox.y + targetBox.height / 2,
    { steps: 16 },
  );
  await page.mouse.up();
}

test.describe("pipeline", () => {
  test("drags within and across columns, keeps order after reload and updates figures", async ({
    page,
  }) => {
    await page.goto("/pipeline");
    await expect(page.getByRole("heading", { name: "Pipeline", exact: true })).toBeVisible();
    await expect(page.getByRole("region", { name: "Pipeline totals" })).toBeVisible();

    const bannerBefore = await page
      .getByRole("region", { name: "Pipeline totals" })
      .innerText();

    // Reorder within New by dragging one card onto another.
    const before = await column(page, "New").locator("h3").allTextContents();
    const firstMove = page.waitForResponse(
      (response) =>
        response.url().includes("/move") && response.request().method() === "PATCH",
    );
    await dragCard(page, "Fleet upgrade", card(page, "Route planning"));
    expect((await firstMove).status()).toBe(200);
    const after = await column(page, "New").locator("h3").allTextContents();
    expect(after).not.toEqual(before);
    expect([...after].sort()).toEqual([...before].sort());

    await page.reload();
    await expect(column(page, "New").locator("h3")).toHaveText(after);

    // Drag across columns: Fleet upgrade into Qualified.
    const secondMove = page.waitForResponse(
      (response) =>
        response.url().includes("/move") && response.request().method() === "PATCH",
    );
    await dragCard(page, "Fleet upgrade", card(page, "CRM rollout"));
    expect((await secondMove).status()).toBe(200);
    await expect(column(page, "Qualified")).toContainText("Fleet upgrade");
    await expect(column(page, "New")).not.toContainText("Fleet upgrade");
    await expect(card(page, "Fleet upgrade")).toContainText("25%");
    await expect(card(page, "Fleet upgrade").getByText(/\d+ days? late/)).toBeVisible();

    const bannerAfter = await page
      .getByRole("region", { name: "Pipeline totals" })
      .innerText();
    expect(bannerAfter).not.toBe(bannerBefore);

    await page.reload();
    await expect(column(page, "Qualified")).toContainText("Fleet upgrade");
    await expect(column(page, "New")).not.toContainText("Fleet upgrade");
  });

  test("adds a deal straight into a column", async ({ page }) => {
    const name = uniqueName("E2E Column Deal");
    await page.goto("/pipeline");
    await column(page, "Proposal").getByRole("button", { name: "Add deal" }).click();
    await expect(page.getByLabel(/^Stage/)).toHaveValue("proposal");
    await page.getByLabel(/^Name/).fill(name);
    await page.getByLabel(/^Organization/).selectOption({ label: "Tailspin Toys" });
    await page.getByLabel(/^Value/).fill("31000");
    await page.getByRole("button", { name: "Create deal" }).click();
    await expect(page.getByText("Deal created.")).toBeVisible();
    await expect(column(page, "Proposal")).toContainText(name);

    await page.reload();
    await expect(column(page, "Proposal")).toContainText(name);
  });

  test("moves a card from the keyboard menu, announces it and persists it", async ({
    page,
  }) => {
    await page.goto("/pipeline");
    const cardLocator = card(page, "CRM rollout");
    await cardLocator.getByRole("button", { name: "Actions for CRM rollout" }).click();
    await page.getByRole("menuitem", { name: "Move to stage" }).click();
    await page.getByRole("menuitem", { name: "Proposal" }).click();

    await expect(page.getByTestId("pipeline-announcer")).toContainText(
      /CRM rollout moved to Proposal, position \d+ of \d+\./,
    );
    await expect(column(page, "Proposal")).toContainText("CRM rollout");

    await page.reload();
    await expect(column(page, "Proposal")).toContainText("CRM rollout");
  });

  test("restores the board when a move fails", async ({ page }) => {
    await page.goto("/pipeline");
    await expect(card(page, "Website redesign")).toBeVisible();
    const before = await column(page, "Proposal").locator("h3").allTextContents();

    await page.route("**/api/deals/*/move", (route) =>
      route.fulfill({
        status: 500,
        contentType: "application/json",
        body: JSON.stringify({ detail: "boom" }),
      }),
    );
    await card(page, "Website redesign")
      .getByRole("button", { name: "Actions for Website redesign" })
      .click();
    await page.getByRole("menuitem", { name: "Move down" }).click();
    await expect(
      page.getByText("Couldn't move the deal. Try again."),
    ).toBeVisible();
    await expect(column(page, "Proposal").locator("h3")).toHaveText(before);

    await page.reload();
    await expect(column(page, "Proposal").locator("h3")).toHaveText(before);
  });
});
