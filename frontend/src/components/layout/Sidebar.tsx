import { NavLink } from "react-router-dom";
import { cn } from "../../lib/cn";
import { NAV_ITEMS } from "./navItems";

export function Sidebar() {
  return (
    <aside className="flex w-[232px] shrink-0 flex-col bg-sidebar px-5 py-[26px]">
      <div className="mb-10 ml-3 mt-1">
        <NavLink to="/" className="text-[21px] font-semibold tracking-[-0.025em] text-ink-on-dark">
          Accountable<span className="text-primary">.</span>
        </NavLink>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  "flex h-11 items-center gap-3 rounded-[12px] px-3 text-[14px] font-medium transition-colors",
                  isActive
                    ? "bg-primary font-semibold text-on-brand shadow-nav"
                    : "text-ink-on-dark/78 hover:bg-on-dark-hover hover:text-ink-on-dark",
                )
              }
            >
              <Icon aria-hidden="true" className="h-5 w-5" strokeWidth={1.75} />
              {item.label}
            </NavLink>
          );
        })}
      </nav>
    </aside>
  );
}
