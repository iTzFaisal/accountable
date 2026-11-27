import { expect, test } from "./fixtures";

const SECTIONS = ["organizations", "contacts", "deals"];

test.describe("section tables", () => {
  for (const section of SECTIONS) {
    test(`${section} shows every column and its row actions at 1280 px`, async ({ page }) => {
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.goto(`/${section}`);
      const table = page.getByRole("table");
      const firstRow = table.getByRole("row").nth(1);
      await expect(firstRow).toBeVisible();

      const fits = await table.evaluate((element) => {
        const box = element.parentElement as HTMLElement;
        return box.scrollWidth <= box.clientWidth;
      });
      expect(fits).toBe(true);
      await expect(firstRow.getByRole("button", { name: /^Delete / })).toBeInViewport({
        ratio: 1,
      });
    });

    test(`${section} scrolls inside its panel at 1024 px`, async ({ page }) => {
      await page.setViewportSize({ width: 1024, height: 900 });
      await page.goto(`/${section}`);
      await expect(page.getByRole("table").getByRole("row").nth(1)).toBeVisible();
      const pageWidth = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(pageWidth).toBe(1024);
    });
  }
});
