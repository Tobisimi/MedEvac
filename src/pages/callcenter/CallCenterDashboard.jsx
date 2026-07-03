import { useState, useEffect, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { dispatchRiderPush } from "../../lib/pushNotifications";
import { createRide } from "../../lib/createRide";

export default function CallCenterDashboard() {
  const [zones, setZones] = useState([]);
  const [riders, setRiders] = useState([]);
  const [activeRides, setActiveRides] = useState([]);
  const [dispatching, setDispatching] = useState(false);
  const [dispatchAlert, setDispatchAlert] = useState("");

  const [patientName, setPatientName] = useState("");
  const [landmark, setLandmark] = useState("");
  const [callerPhone, setCallerPhone] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState("");

  const fetchZonesAndRiders = useCallback(async () => {
    const [{ data: zoneData }, { data: riderData }] = await Promise.all([
      supabase.from("zones").select("*").order("name"),
      supabase
        .from("riders")
        .select("id, full_name, phone_number, zone_id, status")
        .order("full_name"),
    ]);
    setZones(zoneData || []);
    setRiders(riderData || []);
  }, []);

  const fetchActiveRides = useCallback(async () => {
    let { data, error } = await supabase
      .from("rides")
      .select("*")
      .eq("created_by_operator", true)
      .in("status", ["pending", "accepted", "picked_up"])
      .order("requested_at", { ascending: false });

    if (error?.message?.includes("created_by_operator")) {
      ({ data } = await supabase
        .from("rides")
        .select("*")
        .in("status", ["pending", "accepted", "picked_up"])
        .order("requested_at", { ascending: false }));
    }

    setActiveRides(data || []);
  }, []);

  const getZoneName = (zoneId) =>
    zones.find((zone) => zone.id === zoneId)?.name || "Unknown";

  useEffect(() => {
    fetchZonesAndRiders();
    fetchActiveRides();

    const channel = supabase
      .channel("callcenter-rides")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides" },
        () => fetchActiveRides(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "riders" },
        () => fetchZonesAndRiders(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [fetchZonesAndRiders, fetchActiveRides]);

  const getZoneRiders = (zoneId) =>
    riders.filter((rider) => rider.zone_id === zoneId);

  const isZoneUncovered = (zoneId) => {
    const zoneRiders = getZoneRiders(zoneId);
    const zone = zones.find((z) => z.id === zoneId);
    if (!zone) return true;

    const primary = riders.find((r) => r.id === zone.primary_rider_id);
    const backup = riders.find((r) => r.id === zone.backup_rider_id);
    const primaryAvailable = primary?.status === "available";
    const backupAvailable = backup?.status === "available";

    return !primaryAvailable && !backupAvailable;
  };

  const handleDispatch = async (e) => {
    e.preventDefault();
    setDispatchAlert("");

    if (!callerPhone.trim() || !selectedZoneId || !landmark.trim()) {
      setDispatchAlert("Phone number, landmark, and zone are required.");
      return;
    }

    setDispatching(true);

    const patientId = crypto.randomUUID();
    const { error: patientError } = await supabase.from("patients").insert({
      id: patientId,
      full_name: patientName.trim() || "Caller",
      phone_number: callerPhone.trim(),
    });

    if (patientError) {
      setDispatchAlert("Could not save caller details. Please try again.");
      setDispatching(false);
      return;
    }

    const { data: ride, error: rideError } = await createRide(supabase, {
      patient_id: patientId,
      landmark_note: landmark.trim(),
      status: "pending",
      zone_id: selectedZoneId,
      created_by_operator: true,
      requested_at: new Date().toISOString(),
    });

    if (rideError || !ride) {
      setDispatchAlert(
        `Could not create emergency ride: ${rideError?.message || "Please try again."}`,
      );
      setDispatching(false);
      return;
    }

    await dispatchRiderPush(ride.id, selectedZoneId);

    if (isZoneUncovered(selectedZoneId)) {
      setDispatchAlert(
        "Ride created, but no riders are available in this zone. Call riders below immediately.",
      );
    } else {
      setDispatchAlert("Emergency dispatched to primary rider in zone.");
    }

    setPatientName("");
    setLandmark("");
    setCallerPhone("");
    setSelectedZoneId("");
    fetchActiveRides();
    setDispatching(false);
  };

  const selectedZoneRiders = selectedZoneId
    ? getZoneRiders(selectedZoneId)
    : [];

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-[#1A1A2E] text-white px-6 py-4">
        <h1 className="text-2xl font-bold">MedEvac Call Center</h1>
        <p className="text-sm opacity-80">Manual emergency dispatch</p>
      </header>

      <div className="p-6 max-w-6xl mx-auto grid lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold text-[#C0392B] mb-4">
            New Emergency
          </h2>
          <form onSubmit={handleDispatch} className="space-y-4">
            <div>
              <label className="block text-sm font-medium mb-1">
                Patient name (optional)
              </label>
              <input
                type="text"
                value={patientName}
                onChange={(e) => setPatientName(e.target.value)}
                className="w-full border rounded p-2"
                placeholder="e.g. Chioma Eze"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Location / landmark
              </label>
              <input
                type="text"
                value={landmark}
                onChange={(e) => setLandmark(e.target.value)}
                className="w-full border rounded p-2"
                placeholder="e.g. Near yellow church, behind Mama Caro shop"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">
                Caller phone number
              </label>
              <input
                type="tel"
                value={callerPhone}
                onChange={(e) => setCallerPhone(e.target.value)}
                className="w-full border rounded p-2"
                placeholder="e.g. 08012345678"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Zone</label>
              <select
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full border rounded p-2"
                required
              >
                <option value="">Select zone</option>
                {zones.map((zone) => (
                  <option key={zone.id} value={zone.id}>
                    {zone.name}
                  </option>
                ))}
              </select>
            </div>

            {selectedZoneId && isZoneUncovered(selectedZoneId) && (
              <div className="bg-red-50 border border-red-300 text-red-800 p-3 rounded text-sm">
                No riders available in this zone. You will need to call riders
                manually after dispatch.
              </div>
            )}

            {dispatchAlert && (
              <div
                className={`p-3 rounded text-sm ${
                  dispatchAlert.includes("no riders")
                    ? "bg-amber-50 border border-amber-300 text-amber-900"
                    : "bg-green-50 border border-green-300 text-green-900"
                }`}
              >
                {dispatchAlert}
              </div>
            )}

            <button
              type="submit"
              disabled={dispatching}
              className="w-full bg-[#C0392B] hover:bg-red-700 text-white py-3 rounded font-bold text-lg disabled:opacity-50"
            >
              {dispatching ? "Dispatching..." : "DISPATCH"}
            </button>
          </form>

          {selectedZoneId && selectedZoneRiders.length > 0 && (
            <div className="mt-6 border-t pt-4">
              <h3 className="font-bold mb-2">Riders in selected zone</h3>
              <p className="text-xs text-gray-500 mb-2">
                Call these numbers if dispatch fails or times out.
              </p>
              <ul className="space-y-2">
                {selectedZoneRiders.map((rider) => (
                  <li
                    key={rider.id}
                    className="flex justify-between items-center text-sm border rounded p-2"
                  >
                    <span>
                      {rider.full_name} —{" "}
                      <span className="capitalize">{rider.status}</span>
                    </span>
                    <a
                      href={`tel:${rider.phone_number}`}
                      className="text-blue-600 font-medium"
                    >
                      {rider.phone_number}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="bg-white rounded-lg shadow p-6">
          <h2 className="text-xl font-bold mb-4">Active Call-Center Rides</h2>
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {activeRides.length === 0 && (
              <p className="text-gray-500 text-sm">No active dispatches.</p>
            )}
            {activeRides.map((ride) => {
              const elapsedMin = ride.requested_at
                ? Math.round(
                    (Date.now() - new Date(ride.requested_at).getTime()) /
                      60000,
                  )
                : null;
              return (
              <div
                key={ride.id}
                className="border rounded p-3 text-sm space-y-1"
              >
                <p className="font-semibold capitalize">
                  Status: {ride.status}
                </p>
                <p>Zone: {getZoneName(ride.zone_id)}</p>
                <p>Landmark: {ride.landmark_note || "—"}</p>
                {elapsedMin != null && (
                  <p>Time elapsed: {elapsedMin} min</p>
                )}
                <p className="text-xs text-gray-500">
                  Dispatched:{" "}
                  {ride.requested_at
                    ? new Date(ride.requested_at).toLocaleString()
                    : "—"}
                </p>
                <a
                  href="/admin"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-block text-[#C0392B] font-medium text-xs mt-1"
                >
                  Escalate to Admin →
                </a>
              </div>
            );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
