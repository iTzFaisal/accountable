import { cn } from "../../lib/cn";

export function KpiTile({
  label,
  value,
  context,
  className,
}: {
  label: string;
  value: string;
  context?: string;
  className?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <p className="text-[12px] font-semibold leading-tight text-ink-on-dark/65">
        {label}
      </p>
      <p className="mono mt-2 text-[32px] font-medium leading-none tracking-[-0.045em] text-white min-[1180px]:text-[clamp(30px,2.6vw,40px)]">
        {value}
      </p>
      {context ? (
        <p className="mt-2 text-[12px] text-ink-on-dark/60">{context}</p>
      ) : null}
    </div>
  );
}
