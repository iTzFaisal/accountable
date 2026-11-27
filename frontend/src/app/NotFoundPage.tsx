import { Link } from "react-router-dom";

export function NotFoundPage() {
  return (
    <div className="panel mx-auto mt-16 max-w-[520px] p-10 text-center">
      <p className="mono text-[12px] font-medium uppercase tracking-[0.08em] text-ink-muted">404</p>
      <h1 className="serif mt-2 text-[26px] font-normal italic text-ink">
        This page does not exist.
      </h1>
      <p className="mt-2 text-[14px] leading-6 text-ink-muted">
        Check the address, or head back to the dashboard.
      </p>
      {/* One link styled as the primary button: a single, named tab stop. */}
      <Link
        to="/"
        className="mt-6 inline-flex h-10 items-center justify-center rounded-[12px] bg-primary px-4 text-[13.5px] font-semibold text-on-brand shadow-primary transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        Back to dashboard
      </Link>
    </div>
  );
}
