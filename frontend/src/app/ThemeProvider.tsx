import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import {
  DARK_QUERY,
  applyTheme,
  readThemeChoice,
  resolveTheme,
  saveThemeChoice,
  type Theme,
  type ThemeChoice,
} from "../lib/theme";

interface ThemeContextValue {
  /** What the person chose. */
  choice: ThemeChoice;
  /** The mode on screen, with System resolved. */
  theme: Theme;
  setChoice: (choice: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function initialState() {
  const choice = readThemeChoice();
  const theme = resolveTheme(choice);
  applyTheme(theme);
  return { choice, theme };
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState(initialState);

  const setChoice = useCallback((choice: ThemeChoice) => {
    const theme = resolveTheme(choice);
    saveThemeChoice(choice);
    applyTheme(theme);
    setState({ choice, theme });
  }, []);

  useEffect(() => {
    if (state.choice !== "system") return;
    const media = window.matchMedia(DARK_QUERY);
    const follow = () => {
      const theme = resolveTheme("system");
      applyTheme(theme);
      setState({ choice: "system", theme });
    };
    media.addEventListener("change", follow);
    return () => media.removeEventListener("change", follow);
  }, [state.choice]);

  return (
    <ThemeContext.Provider value={{ choice: state.choice, theme: state.theme, setChoice }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const value = useContext(ThemeContext);
  if (!value) {
    throw new Error("useTheme must be used inside ThemeProvider");
  }
  return value;
}
