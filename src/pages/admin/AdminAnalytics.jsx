import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { supabase } from "../../lib/supabase";
import AdminStatCard from "../../components/ui/AdminStatCard";
import Button from "../../components/ui/Button";
import { useToast } from "../../context/ToastContext";

function avgMinutes(rows, startField, endField) {
  const diffs = rows
    .filter((r) => r[startField] && r[endField])
    .map(
      (r) =>
        (new Date(r[endField]) - new Date(r[startField])) / (1000 * 60),
    );
  if (!diffs.length) return null;
  return Math.round(diffs.reduce((a, b) => a + b, 0) / diffs.length);
}

export default function AdminAnalytics() {
  const [rides, setRides] = useState([]);
  const { toast } = useToast();

  useEffect(() => {
    supabase
      .from("rides")
      .select("*")
      .order("requested_at", { ascending: false })
      .then(({ data }) => setRides(data || []));
  }, []);

  const now = new Date();
  const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfWeek = new Date(startOfDay);
  startOfWeek.setDate(startOfWeek.getDate() - 7);
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const countSince = (date) =>
    rides.filter((r) => r.requested_at && new Date(r.requested_at) >= date)
      .length;

  const completed = rides.filter((r) => r.status === "dropped_off");
  const avgResponse = avgMinutes(completed, "requested_at", "accepted_at");
  const avgPickup = avgMinutes(completed, "accepted_at", "picked_up_at");

  const exportCsv = () => {
    const headers = [
      "id",
      "status",
      "requested_at",
      "accepted_at",
      "picked_up_at",
      "dropped_off_at",
    ];
    const rows = rides.map((r) =>
      headers.map((h) => r[h] ?? "").join(","),
    );
    const csv = [headers.join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "medevac-rides.csv";
    a.click();
    URL.revokeObjectURL(url);
    toast("Ride data exported.", "success");
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <h2 className="text-xl font-bold text-navy">Analytics</h2>
        <Button variant="primary" size="sm" onClick={exportCsv}>
          <Download className="w-4 h-4" aria-hidden />
          Export CSV
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <AdminStatCard label="Rides today" value={countSince(startOfDay)} />
        <AdminStatCard label="Rides this week" value={countSince(startOfWeek)} />
        <AdminStatCard label="Rides this month" value={countSince(startOfMonth)} />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <AdminStatCard
          label="Avg response time (min)"
          value={avgResponse ?? "—"}
        />
        <AdminStatCard
          label="Avg pickup time (min)"
          value={avgPickup ?? "—"}
        />
      </div>
    </div>
  );
}
