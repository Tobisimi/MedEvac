import { NavLink } from "react-router-dom";
import { Home, Bot, ClipboardList, User } from "lucide-react";
import { cn } from "../../lib/cn";

const TABS = [
  { to: "/patient", label: "Home", icon: Home, end: true },
  { to: "/patient/ai-assistant", label: "AI Help", icon: Bot },
  { to: "/patient/history", label: "History", icon: ClipboardList },
  { to: "/patient/profile", label: "Profile", icon: User },
];

export default function PatientBottomNav() {
  return (
    <nav
      className="fixed bottom-0 inset-x-0 bg-surface-card border-t border-border safe-area-pb z-40"
      aria-label="Patient navigation"
    >
      <div className="flex justify-around items-stretch max-w-lg mx-auto">
        {TABS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) =>
              cn(
                "flex flex-col items-center justify-center gap-0.5 flex-1 min-h-[56px] py-2 text-xs font-medium transition-colors",
                isActive
                  ? "text-emergency"
                  : "text-muted hover:text-navy",
              )
            }
          >
            {({ isActive }) => (
              <>
                <Icon
                  className="w-5 h-5"
                  strokeWidth={isActive ? 2.5 : 2}
                  aria-hidden
                />
                <span>{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
