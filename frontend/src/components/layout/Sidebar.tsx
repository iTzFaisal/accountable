import { NavLink } from "react-router-dom";
import {
  Briefcase,
  Building2,
  KanbanSquare,
  LayoutDashboard,
  Users,
} from "lucide-react";
import { cn } from "../../lib/cn";

const NAV = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard, end: true },
  { to: "/organizations", label: "Organizations", icon: Building2 },
  { to: "/contacts", label: "Contacts", icon: Users },
  { to: "/deals", label: "Deals", icon: Briefcase },
  { to: "/pipeline", label: "Pipeline", icon: KanbanSquare },
];

export function Sidebar() {
  return (
    <aside className="flex w-[232px] shrink-0 flex-col bg-sidebar px-5 py-[26px]">
      <div className="mb-10 ml-3 mt-1">
        <NavLink
          to="/"
          className="text-[21px] font-semibold tracking-[-0.025em] text-ink-on-dark"
        >
          Accountable<span className="text-primary">.</span>
        </NavLink>
      </div>
      <nav aria-label="Main" className="flex flex-col gap-1">
        {NAV.map((item) => {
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
                    ? "bg-primary font-semibold text-ink shadow-[0_6px_16px_rgba(0,0,0,0.12)]"
                    : "text-ink-on-dark/78 hover:bg-white/[0.08] hover:text-ink-on-dark",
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
