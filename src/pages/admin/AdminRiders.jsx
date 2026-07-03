import { useState, useEffect, Fragment } from "react";
import { Users } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import Card, { CardTitle } from "../../components/ui/Card";
import Button from "../../components/ui/Button";
import StatusPill from "../../components/ui/StatusPill";
import { SkeletonCard } from "../../components/ui/Skeleton";

const selectClassName =
  "w-full min-h-touch px-2 py-1.5 rounded-lg border border-border bg-surface-card text-navy text-sm focus:border-info focus:ring-1 focus:ring-info";

export default function AdminRiders() {
  const [riders, setRiders] = useState([]);
  const [zones, setZones] = useState([]);
  const [expandedRiderId, setExpandedRiderId] = useState(null);
  const [rejections, setRejections] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  const fetchRiders = async () => {
    const [{ data: riderData }, { data: zoneData }] = await Promise.all([
      supabase.from("riders").select("*").order("full_name"),
      supabase.from("zones").select("id, name"),
    ]);
    setRiders(riderData || []);
    setZones(zoneData || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchRiders();

    const channel = supabase
      .channel("admin-riders")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "riders" },
        () => fetchRiders(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const loadRiderDetails = async (riderId) => {
    if (expandedRiderId === riderId) {
      setExpandedRiderId(null);
      return;
    }

    setExpandedRiderId(riderId);
    const [{ data: rejectionData }, { data: absenceData }] = await Promise.all([
      supabase
        .from("ride_rejections")
        .select("*, rides(status, requested_at)")
        .eq("rider_id", riderId)
        .order("timestamp", { ascending: false }),
      supabase
        .from("rider_absences")
        .select("*")
        .eq("rider_id", riderId)
        .order("submitted_at", { ascending: false }),
    ]);
    setRejections(rejectionData || []);
    setAbsences(absenceData || []);
  };

  const updateRider = async (riderId, updates, successMessage) => {
    const { error } = await supabase
      .from("riders")
      .update(updates)
      .eq("id", riderId);
    if (error) {
      toast(error.message, "error");
      return;
    }
    if (successMessage) toast(successMessage, "success");
    fetchRiders();
  };

  if (loading) {
    return (
      <div className="space-y-3">
        <SkeletonCard />
        <SkeletonCard />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-navy">Rider management</h2>

      <Card padding={false} className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-surface border-b border-border">
              <tr>
                <th className="text-left p-3 font-semibold text-navy">Name</th>
                <th className="text-left p-3 font-semibold text-navy">Zone</th>
                <th className="text-left p-3 font-semibold text-navy">Status</th>
                <th className="text-left p-3 font-semibold text-navy">Verified</th>
                <th className="text-left p-3 font-semibold text-navy">Warnings</th>
                <th className="text-left p-3 font-semibold text-navy">Trips</th>
                <th className="text-left p-3 font-semibold text-navy">Actions</th>
              </tr>
            </thead>
            <tbody>
              {riders.map((rider) => (
                <Fragment key={rider.id}>
                  <tr className="border-b border-border hover:bg-surface/80">
                    <td className="p-3 font-medium text-navy">{rider.full_name}</td>
                    <td className="p-3">
                      <select
                        value={rider.zone_id || ""}
                        onChange={(e) =>
                          updateRider(
                            rider.id,
                            { zone_id: e.target.value || null },
                            "Zone updated",
                          )
                        }
                        className={selectClassName}
                        aria-label={`Zone for ${rider.full_name}`}
                      >
                        <option value="">Unassigned</option>
                        {zones.map((zone) => (
                          <option key={zone.id} value={zone.id}>
                            {zone.name}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-3">
                      <StatusPill status={rider.status} />
                    </td>
                    <td className="p-3">
                      {rider.is_verified ? (
                        <span className="text-success font-medium text-xs">
                          Verified
                        </span>
                      ) : (
                        <span className="text-muted text-xs">Pending</span>
                      )}
                    </td>
                    <td className="p-3 text-navy">{rider.warning_count || 0}</td>
                    <td className="p-3 text-navy">
                      {rider.monthly_trips_count || 0}
                    </td>
                    <td className="p-3">
                      <div className="flex flex-wrap gap-1.5">
                        {!rider.is_verified && (
                          <Button
                            size="sm"
                            variant="success"
                            onClick={() =>
                              updateRider(rider.id, { is_verified: true }, "Rider approved")
                            }
                          >
                            Approve
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            updateRider(
                              rider.id,
                              { warning_count: (rider.warning_count || 0) + 1 },
                              "Warning issued",
                            )
                          }
                        >
                          Warn
                        </Button>
                        {rider.status !== "suspended" && (
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() =>
                              updateRider(
                                rider.id,
                                { status: "suspended" },
                                "Rider suspended",
                              )
                            }
                          >
                            Suspend
                          </Button>
                        )}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => loadRiderDetails(rider.id)}
                        >
                          {expandedRiderId === rider.id ? "Hide" : "Details"}
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {expandedRiderId === rider.id && (
                    <tr>
                      <td colSpan={7} className="p-4 bg-surface">
                        <div className="grid md:grid-cols-2 gap-4">
                          <div>
                            <h3 className="font-semibold text-navy mb-2">
                              Rejection history
                            </h3>
                            {rejections.length === 0 ? (
                              <p className="text-muted text-sm">None recorded</p>
                            ) : (
                              <ul className="space-y-2 text-sm">
                                {rejections.map((r) => (
                                  <li
                                    key={r.id}
                                    className="border-b border-border pb-2 text-navy"
                                  >
                                    {r.reason_given}
                                    <span className="block text-xs text-muted mt-0.5">
                                      {new Date(r.timestamp).toLocaleString()}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                          <div>
                            <h3 className="font-semibold text-navy mb-2">
                              Absence requests
                            </h3>
                            {absences.length === 0 ? (
                              <p className="text-muted text-sm">None recorded</p>
                            ) : (
                              <ul className="space-y-2 text-sm">
                                {absences.map((a) => (
                                  <li
                                    key={a.id}
                                    className="border-b border-border pb-2 text-navy"
                                  >
                                    {a.shift_date}: {a.reason}
                                    <span className="block text-xs text-muted mt-0.5">
                                      {new Date(a.submitted_at).toLocaleString()}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </div>
                        <p className="text-xs text-muted mt-3">
                          Shift schedule:{" "}
                          {rider.shift_schedule
                            ? JSON.stringify(rider.shift_schedule)
                            : "Not set"}
                        </p>
                      </td>
                    </tr>
                  )}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
        {riders.length === 0 && (
          <div className="p-8 text-center">
            <Users className="w-10 h-10 text-muted mx-auto mb-3" aria-hidden />
            <p className="text-muted">No riders found.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
