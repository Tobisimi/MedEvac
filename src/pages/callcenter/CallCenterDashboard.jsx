import { useState, useEffect, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { dispatchRiderPush } from "../../lib/pushNotifications";
import { createRide } from "../../lib/createRide";
import PageHeader from "../../components/layout/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardTitle } from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import StatusPill from "../../components/ui/StatusPill";
import { useToast } from "../../context/ToastContext";
import { ExternalLink, Phone } from "lucide-react";

export default function CallCenterDashboard() {
  const [zones, setZones] = useState([]);
  const [riders, setRiders] = useState([]);
  const [activeRides, setActiveRides] = useState([]);
  const [dispatching, setDispatching] = useState(false);

  const [patientName, setPatientName] = useState("");
  const [landmark, setLandmark] = useState("");
  const [callerPhone, setCallerPhone] = useState("");
  const [selectedZoneId, setSelectedZoneId] = useState("");
  const { toast } = useToast();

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

    if (!callerPhone.trim() || !selectedZoneId || !landmark.trim()) {
      toast("Phone number, landmark, and zone are required.", "warning");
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
      toast("Could not save caller details. Please try again.", "error");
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
      toast(
        `Could not create emergency ride: ${rideError?.message || "Please try again."}`,
        "error",
      );
      setDispatching(false);
      return;
    }

    await dispatchRiderPush(ride.id, selectedZoneId);

    if (isZoneUncovered(selectedZoneId)) {
      toast(
        "Ride created, but no riders are available in this zone. Call riders below immediately.",
        "warning",
        8000,
      );
    } else {
      toast("Emergency dispatched to primary rider in zone.", "success");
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
    <div className="min-h-screen bg-surface">
      <PageHeader
        variant="navy"
        title="MedEvac Call Center"
        subtitle="Manual emergency dispatch"
      />

      <div className="p-4 sm:p-6 max-w-6xl mx-auto grid lg:grid-cols-2 gap-6">
        <Card>
          <CardTitle className="text-emergency-dark mb-4">New emergency</CardTitle>
          <form onSubmit={handleDispatch} className="space-y-4">
            <Input
              label="Patient name (optional)"
              type="text"
              value={patientName}
              onChange={(e) => setPatientName(e.target.value)}
              placeholder="e.g. Chioma Eze"
            />
            <Input
              label="Location / landmark"
              type="text"
              value={landmark}
              onChange={(e) => setLandmark(e.target.value)}
              placeholder="e.g. Near yellow church, behind Mama Caro shop"
              required
            />
            <Input
              label="Caller phone number"
              type="tel"
              value={callerPhone}
              onChange={(e) => setCallerPhone(e.target.value)}
              placeholder="e.g. 08012345678"
              required
            />
            <div className="space-y-1">
              <label
                htmlFor="zone-select"
                className="block text-sm font-medium text-navy"
              >
                Zone<span className="text-emergency ml-0.5">*</span>
              </label>
              <select
                id="zone-select"
                value={selectedZoneId}
                onChange={(e) => setSelectedZoneId(e.target.value)}
                className="w-full min-h-touch px-3 py-2 rounded-lg border border-border bg-surface-card text-navy focus:border-info focus:ring-1 focus:ring-info"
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
              <div className="bg-emergency-light border border-emergency/30 text-emergency-dark p-3 rounded-lg text-sm">
                No riders available in this zone. You will need to call riders
                manually after dispatch.
              </div>
            )}

            <Button
              type="submit"
              variant="emergency"
              size="block"
              loading={dispatching}
              disabled={dispatching}
            >
              Dispatch
            </Button>
          </form>

          {selectedZoneId && selectedZoneRiders.length > 0 && (
            <div className="mt-6 border-t border-border pt-4">
              <h3 className="font-semibold text-navy mb-1">
                Riders in selected zone
              </h3>
              <p className="text-xs text-muted mb-3">
                Call these numbers if dispatch fails or times out.
              </p>
              <ul className="space-y-2">
                {selectedZoneRiders.map((rider) => (
                  <li
                    key={rider.id}
                    className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-2 text-sm border border-border rounded-lg p-3"
                  >
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-medium text-navy">
                        {rider.full_name}
                      </span>
                      <StatusPill status={rider.status} />
                    </div>
                    <a
                      href={`tel:${rider.phone_number}`}
                      className="inline-flex items-center gap-1 text-info font-medium hover:underline"
                    >
                      <Phone className="w-4 h-4" aria-hidden />
                      {rider.phone_number}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>

        <Card>
          <CardTitle className="mb-4">Active call-center rides</CardTitle>
          <div className="space-y-3 max-h-[600px] overflow-y-auto">
            {activeRides.length === 0 && (
              <p className="text-muted text-sm">No active dispatches.</p>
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
                  className="border border-border rounded-lg p-3 text-sm space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <StatusPill status={ride.status} />
                    {elapsedMin != null && (
                      <span className="text-xs text-muted">
                        {elapsedMin} min elapsed
                      </span>
                    )}
                  </div>
                  <p>
                    <span className="text-muted">Zone:</span>{" "}
                    {getZoneName(ride.zone_id)}
                  </p>
                  <p>
                    <span className="text-muted">Landmark:</span>{" "}
                    {ride.landmark_note || "—"}
                  </p>
                  <p className="text-xs text-muted">
                    Dispatched:{" "}
                    {ride.requested_at
                      ? new Date(ride.requested_at).toLocaleString()
                      : "—"}
                  </p>
                  <a
                    href="/admin"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-emergency font-medium text-xs hover:underline"
                  >
                    Escalate to admin
                    <ExternalLink className="w-3 h-3" aria-hidden />
                  </a>
                </div>
              );
            })}
          </div>
        </Card>
      </div>
    </div>
  );
}
