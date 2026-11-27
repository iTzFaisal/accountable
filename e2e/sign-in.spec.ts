import type { Page } from "@playwright/test";
import { SESSION_KEY, expect, signInAs, test } from "./fixtures";
import { PEOPLE, STUB_PUBLISHABLE_KEY, TOO_MANY_TRIES_EMAIL } from "./stub/people.mjs";
import { API_PORT, STUB_URL } from "./testDb";

const [, BEN, CLEO] = PEOPLE;

async function expectSignInScreen(page: Page) {
  await expect(page.getByRole("heading", { name: "Sign in", level: 1 })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Main" })).toHaveCount(0);
}

test.describe("sign-in", () => {
  test("signed out, every page shows the sign-in screen and the API refuses", async ({
    signedOutPage,
  }) => {
    for (const path of ["/", "/organizations", "/contacts/1", "/deals", "/pipeline", "/nowhere"]) {
      await signedOutPage.goto(path);
      await expectSignInScreen(signedOutPage);
      await expect(signedOutPage).toHaveURL(new RegExp(`${path}$`));
    }
    const refused = await signedOutPage.request.get(
      `http://127.0.0.1:${API_PORT}/api/organizations`,
      { headers: { "X-Timezone": "UTC" } },
    );
    expect(refused.status()).toBe(401);
    expect(await refused.json()).toEqual({ detail: "Sign in to continue." });
  });

  test("a wrong password and too many tries are explained", async ({ signedOutPage }) => {
    await signedOutPage.goto("/");
    await expect(signedOutPage.getByLabel("Email")).toBeFocused();
    await signedOutPage.getByLabel("Email").fill(BEN.email);
    await signedOutPage.getByLabel("Password").fill("not the password");
    await signedOutPage.getByLabel("Password").press("Enter");
    await expect(signedOutPage.getByRole("alert")).toHaveText(
      "That email and password don't match. Try again.",
    );
    await expect(signedOutPage.getByLabel("Email")).toHaveValue(BEN.email);

    await signedOutPage.getByLabel("Email").fill(TOO_MANY_TRIES_EMAIL);
    await signedOutPage.getByLabel("Password").fill("anything");
    await signedOutPage.getByRole("button", { name: "Sign in" }).click();
    await expect(signedOutPage.getByRole("alert")).toHaveText(
      "Too many tries. Wait a few minutes and try again.",
    );
  });

  test("signing in lands on the address that was asked for", async ({ signedOutPage }) => {
    await signedOutPage.goto("/deals");
    await signInAs(signedOutPage, BEN);
    await expect(signedOutPage).toHaveURL(/\/deals$/);
    await expect(signedOutPage.getByRole("heading", { name: "Deals", exact: true })).toBeVisible();
  });

  test("a session revoked by the stand-in ends, says so and returns to the page", async ({
    signedOutPage: page,
  }) => {
    await page.goto("/organizations");
    await signInAs(page, CLEO);
    await expect(page.getByRole("heading", { name: "Organizations", exact: true })).toBeVisible();

    // Sign Cleo out everywhere, as another device could, then spoil the
    // access token this browser still holds, so the next request needs renewing.
    const stored = await page.evaluate((key) => window.localStorage.getItem(key), SESSION_KEY);
    const session = JSON.parse(stored ?? "{}") as { access_token: string };
    const revoked = await page.request.post(`${STUB_URL}/auth/v1/logout?scope=global`, {
      headers: { apikey: STUB_PUBLISHABLE_KEY, Authorization: `Bearer ${session.access_token}` },
    });
    expect(revoked.status()).toBe(204);
    await page.evaluate((key) => {
      const value = JSON.parse(window.localStorage.getItem(key) ?? "{}");
      value.access_token = `${value.access_token}spoiled`;
      window.localStorage.setItem(key, JSON.stringify(value));
    }, SESSION_KEY);

    await page.reload();
    await expect(page.getByRole("alert")).toHaveText("Your session has ended. Sign in again.");
    await expectSignInScreen(page);
    await expect(page).toHaveURL(/\/organizations$/);

    await signInAs(page, CLEO);
    await expect(page.getByRole("heading", { name: "Organizations", exact: true })).toBeVisible();
  });

  test("signing out returns to the sign-in screen in every tab, and Back shows no data", async ({
    signedOutPage: page,
  }) => {
    await page.goto("/organizations");
    await signInAs(page, BEN);
    await page.getByRole("link", { name: "Northwind Logistics" }).click();
    await expect(page.getByRole("heading", { name: "Northwind Logistics" })).toBeVisible();

    const otherTab = await page.context().newPage();
    await otherTab.goto("/deals");
    await expect(otherTab.getByRole("heading", { name: "Deals", exact: true })).toBeVisible();

    await page.getByRole("button", { name: "User menu, Ben Ward" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expectSignInScreen(page);
    await expectSignInScreen(otherTab);

    await page.goBack();
    await expectSignInScreen(page);
    await expect(page.getByText("Northwind Logistics")).toHaveCount(0);
    await otherTab.close();
  });
});
