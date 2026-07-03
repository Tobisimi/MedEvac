import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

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
  };

  return (
    <div>
      <div className="flex justify-between items-center mb-4">
        <h2 className="text-xl font-bold">Analytics</h2>
        <button
          onClick={exportCsv}
          className="bg-[#1A1A2E] text-white px-4 py-2 rounded font-bold text-sm"
        >
          Export CSV
        </button>
      </div>

      <div className="grid md:grid-cols-3 gap-4 mb-6">
        <StatCard label="Rides Today" value={countSince(startOfDay)} />
        <StatCard label="Rides This Week" value={countSince(startOfWeek)} />
        <StatCard label="Rides This Month" value={countSince(startOfMonth)} />
      </div>

      <div className="grid md:grid-cols-2 gap-4">
        <StatCard
          label="Avg Response Time (min)"
          value={avgResponse ?? "—"}
        />
        <StatCard
          label="Avg Pickup Time (min)"
          value={avgPickup ?? "—"}
        />
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="bg-white rounded-lg p-4 shadow border">
      <p className="text-sm text-gray-600">{label}</p>
      <p className="text-3xl font-bold text-[#1A1A2E] mt-1">{value}</p>
    </div>
  );
}
