import { AlertCircle, RotateCcw } from "lucide-react";
import { Button } from "./Button";

export function ErrorPanel({
  message = "Couldn't load this panel.",
  onRetry,
  compact = false,
}: {
  message?: string;
  onRetry?: () => void;
  compact?: boolean;
}) {
  return (
    <div
      role="alert"
      className={
        compact
          ? "flex items-center gap-3 text-[13px] text-alert-text"
          : "flex flex-col items-center justify-center gap-3 px-6 py-12 text-center"
      }
    >
      <span className="flex items-center gap-2 text-[13px] leading-5 text-alert-text">
        <AlertCircle aria-hidden="true" className="h-4 w-4" />
        {message}
      </span>
      {onRetry ? (
        <Button variant="secondary" size="sm" onClick={onRetry}>
          <RotateCcw aria-hidden="true" className="h-4 w-4" />
          Retry
        </Button>
      ) : null}
    </div>
  );
}
