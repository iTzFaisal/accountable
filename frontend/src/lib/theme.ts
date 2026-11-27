export const THEME_STORAGE_KEY = "accountable-theme";

/** The mode the page is painted in. */
export type Theme = "light" | "dark";

/** What the person chose; System resolves to a mode through the device setting. */
export type ThemeChoice = Theme | "system";

export const THEME_CHOICES: readonly ThemeChoice[] = ["light", "dark", "system"];

export const DARK_QUERY = "(prefers-color-scheme: dark)";

function isThemeChoice(value: unknown): value is ThemeChoice {
  return THEME_CHOICES.includes(value as ThemeChoice);
}

/** Light is the default; a missing, invalid or unreadable value falls back to it. */
export function readThemeChoice(): ThemeChoice {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return isThemeChoice(stored) ? stored : "light";
  } catch {
    return "light";
  }
}

export function saveThemeChoice(choice: ThemeChoice): void {
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, choice);
  } catch {
    // A browser that refuses storage keeps the choice for this session only.
  }
}

export function deviceTheme(): Theme {
  return window.matchMedia(DARK_QUERY).matches ? "dark" : "light";
}

export function resolveTheme(choice: ThemeChoice): Theme {
  return choice === "system" ? deviceTheme() : choice;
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
