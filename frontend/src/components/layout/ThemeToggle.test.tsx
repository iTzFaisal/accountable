import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";
import { ThemeProvider } from "../../app/ThemeProvider";
import { THEME_STORAGE_KEY } from "../../lib/theme";
import { PageHeader } from "./PageHeader";
import { ThemeToggle } from "./ThemeToggle";

function renderInProvider(ui: React.ReactNode) {
  return render(<ThemeProvider>{ui}</ThemeProvider>);
}

describe("ThemeToggle", () => {
  it("starts in light mode and offers dark mode", () => {
    renderInProvider(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
  });

  it("switches to dark, saves it, and switches back", async () => {
    const user = userEvent.setup();
    renderInProvider(<ThemeToggle />);
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });

    await user.click(toggle);
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
  });

  it("starts dark when the stored choice is dark", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    renderInProvider(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("keeps the saved mode when it mounts again", async () => {
    const user = userEvent.setup();
    const first = renderInProvider(<ThemeToggle />);
    await user.click(screen.getByRole("button", { name: "Switch to dark mode" }));
    first.unmount();

    renderInProvider(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  });

  it("uses a tone that reads on the Midnight banners", () => {
    const { rerender } = renderInProvider(<ThemeToggle />);
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveClass("text-ink");
    rerender(
      <ThemeProvider>
        <ThemeToggle tone="banner" />
      </ThemeProvider>,
    );
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toHaveClass(
      "text-ink-on-dark",
    );
  });
});

describe("PageHeader", () => {
  it("renders the toggle beside its actions", () => {
    renderInProvider(
      <PageHeader
        title="Deals"
        actions={
          <button type="button" className="action">
            New deal
          </button>
        }
      />,
    );
    const action = screen.getByRole("button", { name: "New deal" });
    const toggle = screen.getByRole("button", { name: "Switch to dark mode" });
    expect(action).toBeInTheDocument();
    expect(toggle).toBeInTheDocument();
    expect(action.compareDocumentPosition(toggle) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
