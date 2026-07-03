import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { cn } from "../../lib/cn";
import Button from "../../components/ui/Button";

const navItems = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/rides", label: "Rides" },
  { to: "/admin/riders", label: "Riders" },
  { to: "/admin/hospitals", label: "Hospitals" },
  { to: "/admin/analytics", label: "Analytics" },
];

export default function AdminLayout() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-surface">
      <header className="bg-navy text-white px-4 sm:px-6 py-4">
        <div className="flex items-start justify-between gap-4 max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-bold tracking-tight">MedEvac Admin</h1>
            <p className="text-sm opacity-90 mt-1">Live operations dashboard</p>
          </div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => navigate("/admin/login")}
            className="text-white hover:bg-white/10 shrink-0"
            aria-label="Exit admin dashboard"
          >
            <LogOut className="w-4 h-4" aria-hidden />
            Exit
          </Button>
        </div>
      </header>

      <nav
        className="bg-surface-card border-b border-border px-4 sm:px-6 flex flex-wrap gap-x-1 gap-y-0"
        aria-label="Admin navigation"
      >
        {navItems.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) =>
              cn(
                "py-3 px-3 border-b-2 font-medium text-sm whitespace-nowrap transition-colors",
                isActive
                  ? "border-emergency text-emergency"
                  : "border-transparent text-muted hover:text-navy",
              )
            }
          >
            {item.label}
          </NavLink>
        ))}
      </nav>

      <main className="p-4 sm:p-6 max-w-7xl mx-auto w-full">
        <Outlet />
      </main>
    </div>
  );
}
