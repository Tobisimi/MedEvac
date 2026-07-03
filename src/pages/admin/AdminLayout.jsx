import { Link, Outlet, useLocation } from "react-router-dom";

const navItems = [
  { to: "/admin", label: "Overview", end: true },
  { to: "/admin/rides", label: "Rides" },
  { to: "/admin/riders", label: "Riders" },
  { to: "/admin/hospitals", label: "Hospitals" },
  { to: "/admin/analytics", label: "Analytics" },
];

export default function AdminLayout() {
  const location = useLocation();

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-[#1A1A2E] text-white px-6 py-4">
        <h1 className="text-2xl font-bold">MedEvac Admin</h1>
        <p className="text-sm opacity-80">Live operations dashboard</p>
      </header>

      <nav className="bg-white border-b px-6 flex gap-6">
        {navItems.map((item) => {
          const isActive = item.end
            ? location.pathname === item.to
            : location.pathname.startsWith(item.to);
          return (
            <Link
              key={item.to}
              to={item.to}
              className={`py-3 border-b-2 font-medium ${
                isActive
                  ? "border-[#C0392B] text-[#C0392B]"
                  : "border-transparent text-gray-600"
              }`}
            >
              {item.label}
            </Link>
          );
        })}
      </nav>

      <main className="p-6">
        <Outlet />
      </main>
    </div>
  );
}
