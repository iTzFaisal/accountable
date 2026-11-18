import { cn } from "../../lib/cn";
import type { ContactStatusFilter } from "../../lib/tableState";

const OPTIONS: { key: ContactStatusFilter; label: string }[] = [
  { key: "all", label: "All" },
  { key: "lead", label: "Lead" },
  { key: "qualified", label: "Qualified" },
  { key: "customer", label: "Customer" },
];

export function StatusFilter({
  value,
  onChange,
}: {
  value: ContactStatusFilter;
  onChange: (value: ContactStatusFilter) => void;
}) {
  return (
    <div>
      <span className="mb-1.5 block text-[13px] font-semibold text-ink">
        Status
      </span>
      <div
        role="group"
        aria-label="Filter by status"
        className="inline-flex h-10 items-center gap-1 rounded-[12px] bg-surface-muted p-1"
      >
        {OPTIONS.map((option) => (
          <button
            key={option.key}
            type="button"
            aria-pressed={value === option.key}
            onClick={() => onChange(option.key)}
            className={cn(
              "h-8 rounded-[9px] px-3 text-[13px] font-semibold transition-colors",
              value === option.key
                ? "bg-surface text-ink shadow-[0_1px_2px_rgba(7,59,76,0.10)]"
                : "text-ink-muted hover:text-ink",
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}
