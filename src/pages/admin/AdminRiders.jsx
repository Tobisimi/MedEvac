import { useState, useEffect, Fragment } from "react";
import { supabase } from "../../lib/supabase";

export default function AdminRiders() {
  const [riders, setRiders] = useState([]);
  const [zones, setZones] = useState([]);
  const [expandedRiderId, setExpandedRiderId] = useState(null);
  const [rejections, setRejections] = useState([]);
  const [absences, setAbsences] = useState([]);
  const [loading, setLoading] = useState(true);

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

  const updateRider = async (riderId, updates) => {
    const { error } = await supabase
      .from("riders")
      .update(updates)
      .eq("id", riderId);
    if (error) {
      alert(error.message);
      return;
    }
    fetchRiders();
  };

  const approveRider = (riderId) =>
    updateRider(riderId, { is_verified: true });

  const suspendRider = (riderId) =>
    updateRider(riderId, { status: "suspended" });

  const issueWarning = async (riderId, currentCount) => {
    await updateRider(riderId, { warning_count: (currentCount || 0) + 1 });
  };

  const changeZone = (riderId, zoneId) => {
    updateRider(riderId, { zone_id: zoneId || null });
  };

  if (loading) return <p>Loading riders...</p>;

  return (
    <div className="space-y-4">
      <h2 className="text-xl font-bold text-[#1A1A2E]">Rider Management</h2>

      <div className="bg-white rounded-lg shadow overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 border-b">
            <tr>
              <th className="text-left p-3">Name</th>
              <th className="text-left p-3">Zone</th>
              <th className="text-left p-3">Status</th>
              <th className="text-left p-3">Verified</th>
              <th className="text-left p-3">Warnings</th>
              <th className="text-left p-3">Monthly Trips</th>
              <th className="text-left p-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {riders.map((rider) => (
              <Fragment key={rider.id}>
                <tr className="border-b hover:bg-gray-50">
                  <td className="p-3 font-medium">{rider.full_name}</td>
                  <td className="p-3">
                    <select
                      value={rider.zone_id || ""}
                      onChange={(e) => changeZone(rider.id, e.target.value)}
                      className="border rounded p-1"
                    >
                      <option value="">Unassigned</option>
                      {zones.map((zone) => (
                        <option key={zone.id} value={zone.id}>
                          {zone.name}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="p-3 capitalize">{rider.status}</td>
                  <td className="p-3">
                    {rider.is_verified ? (
                      <span className="text-green-700 font-medium">Yes</span>
                    ) : (
                      <span className="text-gray-500">No</span>
                    )}
                  </td>
                  <td className="p-3">{rider.warning_count || 0}</td>
                  <td className="p-3">{rider.monthly_trips_count || 0}</td>
                  <td className="p-3">
                    <div className="flex flex-wrap gap-2">
                      {!rider.is_verified && (
                        <ActionButton
                          label="Approve"
                          onClick={() => approveRider(rider.id)}
                          color="green"
                        />
                      )}
                      <ActionButton
                        label="Warn"
                        onClick={() =>
                          issueWarning(rider.id, rider.warning_count)
                        }
                        color="amber"
                      />
                      {rider.status !== "suspended" && (
                        <ActionButton
                          label="Suspend"
                          onClick={() => suspendRider(rider.id)}
                          color="red"
                        />
                      )}
                      <ActionButton
                        label="Details"
                        onClick={() => loadRiderDetails(rider.id)}
                        color="gray"
                      />
                    </div>
                  </td>
                </tr>
                {expandedRiderId === rider.id && (
                  <tr>
                    <td colSpan={7} className="p-4 bg-gray-50">
                      <div className="grid md:grid-cols-2 gap-4">
                        <div>
                          <h3 className="font-bold mb-2">Rejection History</h3>
                          {rejections.length === 0 ? (
                            <p className="text-gray-500 text-sm">None</p>
                          ) : (
                            <ul className="space-y-1 text-sm">
                              {rejections.map((r) => (
                                <li key={r.id} className="border-b pb-1">
                                  {r.reason_given} —{" "}
                                  {new Date(r.timestamp).toLocaleString()}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                        <div>
                          <h3 className="font-bold mb-2">Absence Requests</h3>
                          {absences.length === 0 ? (
                            <p className="text-gray-500 text-sm">None</p>
                          ) : (
                            <ul className="space-y-1 text-sm">
                              {absences.map((a) => (
                                <li key={a.id} className="border-b pb-1">
                                  {a.shift_date}: {a.reason} —{" "}
                                  {new Date(a.submitted_at).toLocaleString()}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-gray-500 mt-2">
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
        {riders.length === 0 && (
          <p className="p-4 text-gray-500">No riders found in database.</p>
        )}
      </div>
    </div>
  );
}

function ActionButton({ label, onClick, color }) {
  const colors = {
    green: "bg-green-600 hover:bg-green-700",
    amber: "bg-amber-500 hover:bg-amber-600",
    red: "bg-red-600 hover:bg-red-700",
    gray: "bg-gray-500 hover:bg-gray-600",
  };

  return (
    <button
      onClick={onClick}
      className={`text-white px-2 py-1 rounded text-xs font-medium ${colors[color]}`}
    >
      {label}
    </button>
  );
}
