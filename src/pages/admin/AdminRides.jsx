import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminRides() {
  const [rides, setRides] = useState([]);

  useEffect(() => {
    const fetchRides = async () => {
      const { data } = await supabase
        .from("rides")
        .select("*, patients(full_name), riders(full_name, vehicle_plate_number)")
        .order("requested_at", { ascending: false })
        .limit(50);
      setRides(data || []);
    };

    fetchRides();

    const channel = supabase
      .channel("admin-rides-list")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides" },
        () => fetchRides(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <div>
      <h2 className="text-xl font-bold mb-4">All Rides</h2>
      <div className="space-y-3">
        {rides.map((ride) => (
          <div key={ride.id} className="bg-white rounded-lg p-4 shadow border">
            <div className="flex justify-between">
              <span className="font-bold capitalize">{ride.status}</span>
              <span className="text-sm text-gray-500">
                {ride.requested_at
                  ? new Date(ride.requested_at).toLocaleString()
                  : "—"}
              </span>
            </div>
            <p className="text-sm mt-1">
              Patient: {ride.patients?.full_name || "Unknown"}
            </p>
            <p className="text-sm">
              Rider: {ride.riders?.full_name || "Unassigned"}
              {ride.riders?.vehicle_plate_number
                ? ` · ${ride.riders.vehicle_plate_number}`
                : ""}
            </p>
            <p className="text-sm text-gray-600 mt-1">
              Hospital notified: {ride.hospital_notified ? "Yes ✓" : "No"}
            </p>
          </div>
        ))}
        {!rides.length && (
          <p className="text-gray-500">No rides recorded yet.</p>
        )}
      </div>
    </div>
  );
}
