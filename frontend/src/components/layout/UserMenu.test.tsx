import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { jsonResponse, ME, mockApi } from "../../test/api";
import { renderWithProviders } from "../../test/render";
import { THEME_STORAGE_KEY } from "../../lib/theme";
import { UserMenu } from "./UserMenu";

async function openMenu() {
  const user = userEvent.setup();
  const view = renderWithProviders(<UserMenu />);
  const button = await screen.findByRole("button", { name: "User menu, Priya Shah" });
  await user.click(button);
  const menu = await screen.findByRole("menu");
  return { user, button, menu, ...view };
}

beforeEach(() => {
  mockApi({});
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("UserMenu", () => {
  it("is a button named for the person, showing their initials", async () => {
    renderWithProviders(<UserMenu />);
    const button = await screen.findByRole("button", { name: "User menu, Priya Shah" });
    expect(button).toHaveTextContent("PS");
  });

  it("shows the name and the email, with the full email in a title", async () => {
    const long = "a.very.long.address.for.someone@an-especially-long-domain.example";
    mockApi({ "GET /me": () => jsonResponse({ ...ME, email: long }) });
    const { menu } = await openMenu();
    expect(within(menu).getByText("Priya Shah")).toBeVisible();
    expect(within(menu).getByText(long)).toHaveAttribute("title", long);
  });

  it("offers Light, Dark and System in a labelled Theme group, checking the chosen one", async () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { menu } = await openMenu();
    const group = within(menu).getByRole("group", { name: "Theme" });
    const items = within(group).getAllByRole("menuitemradio");
    expect(items.map((item) => item.textContent)).toEqual(["Light", "Dark", "System"]);
    expect(within(group).getByRole("menuitemradio", { name: "Dark" })).toBeChecked();
    expect(within(group).getByRole("menuitemradio", { name: "Light" })).not.toBeChecked();
  });

  it("applies and saves a theme, and keeps the menu open", async () => {
    const { user, menu } = await openMenu();
    await user.click(within(menu).getByRole("menuitemradio", { name: "Dark" }));
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(screen.getByRole("menu")).toBeInTheDocument();
    expect(screen.getByRole("menuitemradio", { name: "Dark" })).toBeChecked();

    await user.click(screen.getByRole("menuitemradio", { name: "System" }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("closes on Esc and returns focus to the button", async () => {
    const { user, button } = await openMenu();
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("menu")).not.toBeInTheDocument();
    expect(button).toHaveFocus();
  });

  it("signs out", async () => {
    const { user, menu, session } = await openMenu();
    await user.click(within(menu).getByRole("menuitem", { name: "Sign out" }));
    expect(session.signOut).toHaveBeenCalledTimes(1);
  });
});
