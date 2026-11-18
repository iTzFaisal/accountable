import { ArrowDown, ArrowUp, ChevronsUpDown } from "lucide-react";
import { cn } from "../../lib/cn";

export function SortButton({
  label,
  active,
  direction,
  onClick,
  className,
}: {
  label: string;
  active: boolean;
  direction: "asc" | "desc";
  onClick: () => void;
  className?: string;
}) {
  const Icon = !active ? ChevronsUpDown : direction === "asc" ? ArrowUp : ArrowDown;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "table-heading inline-flex items-center gap-1.5 rounded-sm py-1 text-left transition-colors",
        active ? "text-ink" : "text-ink-muted hover:text-ink",
        className,
      )}
    >
      {label}
      <Icon
        aria-hidden="true"
        className={cn("h-3.5 w-3.5", active ? "text-primary-text" : "opacity-50")}
      />
    </button>
  );
}
