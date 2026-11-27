import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { act, renderHook } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider, useTheme } from "../app/ThemeProvider";
import { setDeviceDark } from "../test/setup";
import {
  THEME_CHOICES,
  THEME_STORAGE_KEY,
  applyTheme,
  readThemeChoice,
  resolveTheme,
  saveThemeChoice,
} from "./theme";

describe("readThemeChoice", () => {
  it("starts light with no saved value", () => {
    expect(readThemeChoice()).toBe("light");
  });

  it("reads light, dark and system, and falls back to light for anything else", () => {
    for (const choice of ["light", "dark", "system"]) {
      window.localStorage.setItem(THEME_STORAGE_KEY, choice);
      expect(readThemeChoice()).toBe(choice);
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, "sepia");
    expect(readThemeChoice()).toBe("light");
  });

  it("falls back to light when storage cannot be read", () => {
    vi.spyOn(window.localStorage, "getItem").mockImplementation(() => {
      throw new Error("Storage is blocked");
    });
    expect(readThemeChoice()).toBe("light");
  });
});

describe("saveThemeChoice", () => {
  it("writes the choice", () => {
    saveThemeChoice("system");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    saveThemeChoice("dark");
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("dark");
  });

  it("swallows a storage failure", () => {
    vi.spyOn(window.localStorage, "setItem").mockImplementation(() => {
      throw new Error("Storage is blocked");
    });
    expect(() => saveThemeChoice("dark")).not.toThrow();
  });
});

describe("resolveTheme", () => {
  it("keeps light and dark, and resolves system through the device", () => {
    expect(resolveTheme("light")).toBe("light");
    expect(resolveTheme("dark")).toBe("dark");
    expect(resolveTheme("system")).toBe("light");
    setDeviceDark(true);
    expect(resolveTheme("system")).toBe("dark");
    expect(resolveTheme("light")).toBe("light");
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

const root = document.documentElement;

function renderTheme() {
  return renderHook(() => useTheme(), { wrapper: ThemeProvider });
}

describe("ThemeProvider", () => {
  it("applies light by default", () => {
    const { result } = renderTheme();
    expect(result.current.choice).toBe("light");
    expect(result.current.theme).toBe("light");
    expect(root).toHaveAttribute("data-theme", "light");
  });

  it("applies an old saved dark choice", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "dark");
    const { result } = renderTheme();
    expect(result.current.theme).toBe("dark");
    expect(root).toHaveAttribute("data-theme", "dark");
  });

  it("applies light for an invalid saved value", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "midnight");
    renderTheme();
    expect(root).toHaveAttribute("data-theme", "light");
  });

  it("applies a saved system choice through the device and follows its changes", () => {
    window.localStorage.setItem(THEME_STORAGE_KEY, "system");
    setDeviceDark(true);
    const { result } = renderTheme();
    expect(result.current.choice).toBe("system");
    expect(result.current.theme).toBe("dark");
    expect(root).toHaveAttribute("data-theme", "dark");

    act(() => setDeviceDark(false));
    expect(result.current.theme).toBe("light");
    expect(root).toHaveAttribute("data-theme", "light");
  });

  it("saves each choice and stops following the device once another is made", () => {
    const { result } = renderTheme();
    act(() => result.current.setChoice("system"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("system");
    act(() => setDeviceDark(true));
    expect(root).toHaveAttribute("data-theme", "dark");

    act(() => result.current.setChoice("light"));
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe("light");
    act(() => setDeviceDark(false));
    act(() => setDeviceDark(true));
    expect(result.current.theme).toBe("light");
    expect(root).toHaveAttribute("data-theme", "light");
  });
});

describe("first paint", () => {
  const html = readFileSync(resolve(process.cwd(), "index.html"), "utf8");

  it("uses the same storage key as the module", () => {
    const stored = html.match(/localStorage\.getItem\("([^"]+)"\)/);
    expect(stored?.[1]).toBe(THEME_STORAGE_KEY);
    expect(html).toContain('root.setAttribute("data-theme", theme)');
  });

  it("knows the same three choices, and resolves system through the device", () => {
    const named = [...html.matchAll(/choice === "([a-z]+)"/g)].map((match) => match[1]);
    expect(new Set(["light", ...named])).toEqual(new Set(THEME_CHOICES));
    expect(html).toContain('matchMedia("(prefers-color-scheme: dark)")');
  });
});
