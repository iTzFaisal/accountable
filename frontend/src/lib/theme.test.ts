import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { THEME_STORAGE_KEY, applyTheme, readTheme, saveTheme } from "./theme";

describe("readTheme", () => {
  it("starts light with no saved value", () => {
    expect(readTheme()).toBe("light");
  });

  it("reads light and dark, and falls back to light for anything else", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "light");
    expect(readTheme()).toBe("light");
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    expect(readTheme()).toBe("dark");
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readTheme()).toBe("light");
  });

  it("falls back to light when storage cannot be read", () => {
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("Storage is blocked");
    });
    expect(readTheme()).toBe("light");
  });
});

describe("saveTheme", () => {
  it("writes the chosen mode", () => {
    saveTheme("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
    saveTheme("light");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
  });

  it("swallows a storage failure", () => {
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("Storage is blocked");
    });
    expect(() => saveTheme("dark")).not.toThrow();
  });
});

describe("applyTheme", () => {
  it("sets the root attribute for each mode", () => {
    applyTheme("dark");
    expect(document.documentElement).toHaveAttribute("data-theme", "dark");
    expect(document.documentElement.style.colorScheme).toBe("dark");
    applyTheme("light");
    expect(document.documentElement).toHaveAttribute("data-theme", "light");
    expect(document.documentElement.style.colorScheme).toBe("light");
  });

  it("points the theme-color meta at the page token", () => {
    const meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
    vi.spyOn(window, "getComputedStyle").mockReturnValue({
      getPropertyValue: (property: string) => (property === "--page" ? " #04232e " : ""),
    } as CSSStyleDeclaration);
    applyTheme("dark");
    expect(meta.content).toBe("#04232e");
    meta.remove();
  });
});

describe("first paint", () => {
  it("uses the same storage key as the inline script in index.html", () => {
    const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");
    const stored = html.match(/localStorage\.getItem\("([^"]+)"\)/);
    expect(stored?.[1]).toBe(THEME_STORAGE_KEY);
    expect(html).toContain('root.setAttribute("data-theme", theme)');
  });
});
