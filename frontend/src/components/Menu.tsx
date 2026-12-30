import { Building2, Kanban, LayoutDashboard, Tag, User } from "lucide-react";
import { NavLink } from "react-router";

const SECTIONS = [
  { name: "Dashboard", to: "/", icon: LayoutDashboard },
  { name: "Organizations", to: "/organizations", icon: Building2 },
  { name: "Contacts", to: "/contacts", icon: User },
  { name: "Deals", to: "/deals", icon: Tag },
  { name: "Pipeline", to: "/pipeline", icon: Kanban },
];

export function Menu() {
  return (
    <nav aria-label="Main" className="bg-panel text-center">
      <div className="sticky top-0 px-2 py-[22px]">
        <p className="pb-5 text-[15px] font-bold tracking-[-0.03em]">
          Accountable
        </p>
        {SECTIONS.map(({ name, to, icon: Icon }) => (
          <NavLink
            key={name}
            to={to}
            end={to === "/"}
            className="group grid justify-items-center gap-1 rounded-xl py-2 text-[12.5px] font-medium text-quiet aria-[current=page]:font-semibold aria-[current=page]:text-ink"
          >
            <span className="rounded-xl px-3.5 py-2 transition-colors group-hover:bg-page group-aria-[current=page]:bg-new">
              <Icon size={20} strokeWidth={1.8} aria-hidden />
            </span>
            {name}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
