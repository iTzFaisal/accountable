import { Dialog } from "./Dialog";
import { Button } from "./Button";

export interface ConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  message?: string;
  loading?: boolean;
  busy?: boolean;
  error?: string | null;
  confirmLabel?: string;
  onConfirm: () => void;
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  message,
  loading = false,
  busy = false,
  error = null,
  confirmLabel = "Delete",
  onConfirm,
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={title}
      width="confirm"
      testId="confirm-dialog"
      footer={
        <div className="flex items-center justify-end gap-3">
          <Button
            variant="secondary"
            onClick={() => onOpenChange(false)}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={loading || busy || Boolean(error)}
          >
            {busy ? "Deleting…" : confirmLabel}
          </Button>
        </div>
      }
    >
      {loading ? (
        <p className="text-[14px] leading-6 text-ink-muted">
          Checking what goes with it…
        </p>
      ) : error ? (
        <p role="alert" className="text-[14px] leading-6 text-alert-text">
          {error}
        </p>
      ) : (
        <p className="text-[14px] leading-6 text-ink-muted">{message}</p>
      )}
    </Dialog>
  );
}
