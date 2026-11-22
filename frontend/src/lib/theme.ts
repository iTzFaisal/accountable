export const THEME_STORAGE_KEY = "accountable-theme";

export type Theme = "light" | "dark";

/** Light is the default; a missing, invalid or unreadable value falls back to it. */
export function readTheme(): Theme {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function saveTheme(theme: Theme): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // A browser that refuses storage keeps the mode for this session only.
  }
}

/** Sets the root attribute that every token and utility reads. */
export function applyTheme(theme: Theme): void {
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  root.style.colorScheme = theme;
  const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) return;
  const page = getComputedStyle(root).getPropertyValue("--page").trim();
  if (page) meta.setAttribute("content", page);
}
