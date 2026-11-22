import { Link } from "react-router-dom";
import { Button } from "../components/ui/Button";
import { ThemeToggle } from "../components/layout/ThemeToggle";

export function NotFoundPage() {
  return (
    <div className="relative">
      <div className="absolute right-0 top-0">
        <ThemeToggle />
      </div>
      <div className="panel mx-auto mt-16 max-w-[520px] p-10 text-center">
        <p className="mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">
          404
        </p>
        <p className="serif mt-2 text-[26px] italic text-ink">This page does not exist.</p>
        <p className="mt-2 text-[13px] leading-6 text-ink-muted">
          Check the address, or head back to the dashboard.
        </p>
        <Link to="/" className="mt-6 inline-block">
          <Button>Back to dashboard</Button>
        </Link>
      </div>
    </div>
  );
}
