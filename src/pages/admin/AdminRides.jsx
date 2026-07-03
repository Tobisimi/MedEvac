import { useEffect, useState } from "react";
import { Inbox } from "lucide-react";
import { supabase } from "../../lib/supabase";
import Card from "../../components/ui/Card";
import StatusPill from "../../components/ui/StatusPill";
import { SkeletonCard } from "../../components/ui/Skeleton";

export default function AdminRides() {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchRides = async () => {
      const { data } = await supabase
        .from("rides")
        .select("*, patients(full_name), riders(full_name, vehicle_plate_number)")
        .order("requested_at", { ascending: false })
        .limit(50);
      setRides(data || []);
      setLoading(false);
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

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-navy">All rides</h2>
      <div className="space-y-3">
        {rides.map((ride) => (
          <Card key={ride.id}>
            <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
              <StatusPill status={ride.status} />
              <span className="text-sm text-muted">
                {ride.requested_at
                  ? new Date(ride.requested_at).toLocaleString()
                  : "—"}
              </span>
            </div>
            <p className="text-sm text-navy">
              <span className="font-medium">Patient:</span>{" "}
              {ride.patients?.full_name || "Unknown"}
            </p>
            <p className="text-sm text-navy mt-1">
              <span className="font-medium">Rider:</span>{" "}
              {ride.riders?.full_name || "Unassigned"}
              {ride.riders?.vehicle_plate_number
                ? ` · ${ride.riders.vehicle_plate_number}`
                : ""}
            </p>
            <p className="text-sm text-muted mt-2">
              Hospital notified:{" "}
              {ride.hospital_notified ? (
                <span className="text-success font-medium">Yes</span>
              ) : (
                "No"
              )}
            </p>
          </Card>
        ))}
        {!rides.length && (
          <Card className="text-center py-10">
            <Inbox className="w-10 h-10 text-muted mx-auto mb-3" aria-hidden />
            <p className="text-muted">No rides recorded yet.</p>
          </Card>
        )}
      </div>
    </div>
  );
}
