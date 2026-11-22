import { Moon, Sun } from "lucide-react";
import { cn } from "../../lib/cn";
import { useTheme } from "../../app/ThemeProvider";

type Tone = "header" | "banner";

export function ThemeToggle({ tone = "header" }: { tone?: Tone }) {
  const { theme, toggleTheme } = useTheme();
  const label = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const Icon = theme === "dark" ? Sun : Moon;

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={toggleTheme}
      className={cn(
        "grid h-9 w-9 shrink-0 place-items-center rounded-[10px] transition-colors duration-150",
        tone === "banner"
          ? "text-ink-on-dark hover:bg-on-dark-hover hover:text-banner-strong"
          : "text-ink hover:bg-hover-tint",
      )}
    >
      <Icon aria-hidden="true" className="h-[18px] w-[18px]" strokeWidth={1.75} />
    </button>
  );
}
