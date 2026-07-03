import { useState, useEffect, useRef, useCallback } from "react";
import { AlertTriangle } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { GoogleMap, LoadScript, Marker } from "@react-google-maps/api";
import Card, { CardTitle } from "../../components/ui/Card";
import AdminStatCard from "../../components/ui/AdminStatCard";
import StatusPill from "../../components/ui/StatusPill";
import Button from "../../components/ui/Button";
import { cn } from "../../lib/cn";

const mapContainerStyle = { width: "100%", height: "420px" };
const defaultCenter = { lat: 6.5244, lng: 3.3792 };

function playWrongRiderAlert() {
  try {
    const ctx = new AudioContext();
    const playTone = (freq, start, duration) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.frequency.value = freq;
      gain.gain.value = 0.3;
      osc.start(start);
      osc.stop(start + duration);
    };
    playTone(880, 0, 0.15);
    playTone(660, 0.2, 0.15);
    playTone(880, 0.4, 0.2);
  } catch {
    // Audio not available
  }
}

function getZoneColor(zone, ridersById) {
  if (zone.status === "red") return "RED";
  const primary = ridersById[zone.primary_rider_id];
  const backup = ridersById[zone.backup_rider_id];
  const primaryAvailable = primary?.status === "available";
  const backupAvailable = backup?.status === "available";
  if (primaryAvailable && backupAvailable) return "GREEN";
  if (primaryAvailable || backupAvailable) return "YELLOW";
  return "RED";
}

const zoneStatusKey = { GREEN: "green", YELLOW: "yellow", RED: "red" };

const alertStyles = {
  wrong_rider: "bg-emergency-light border-emergency text-emergency-dark",
  uncovered_zone: "bg-warning-light border-warning text-warning",
  pending_request: "bg-surface-muted border-border text-muted-foreground",
};

export default function AdminOverview() {
  const [stats, setStats] = useState({
    activeRides: 0,
    pendingRides: 0,
    availableRiders: 0,
    zonesUncovered: 0,
  });
  const [zones, setZones] = useState([]);
  const [activeRides, setActiveRides] = useState([]);
  const [ridersById, setRidersById] = useState({});
  const [hospitalsById, setHospitalsById] = useState({});
  const [alerts, setAlerts] = useState([]);
  const [priorityAlert, setPriorityAlert] = useState(null);
  const seenWrongRiderIds = useRef(new Set());

  const buildAlerts = useCallback(
    (zoneList, rides, ridersMap, wrongReports) => {
      const items = [];

      wrongReports.forEach((report) => {
        items.push({
          id: `wrong-${report.id}`,
          priority: 1,
          type: "wrong_rider",
          message: "Wrong rider report — immediate action required",
          timestamp: report.timestamp || report.created_at,
        });
      });

      zoneList.forEach((zone) => {
        const color = getZoneColor(zone, ridersMap);
        if (color === "RED" || zone.status === "red") {
          items.push({
            id: `zone-${zone.id}`,
            priority: 2,
            type: "uncovered_zone",
            message: `Zone ${zone.name} is uncovered`,
            timestamp: zone.updated_at,
          });
        }
      });

      rides
        .filter((ride) => ride.status === "pending")
        .forEach((ride) => {
          items.push({
            id: `pending-${ride.id}`,
            priority: 3,
            type: "pending_request",
            message: "Emergency request waiting for rider response",
            timestamp: ride.requested_at,
          });
        });

      return items.sort((a, b) => a.priority - b.priority);
    },
    [],
  );

  const refreshDashboard = useCallback(async () => {
    const [
      { data: rides },
      { data: riders },
      { data: zoneList },
      { data: hospitals },
      { data: wrongReports },
    ] = await Promise.all([
      supabase
        .from("rides")
        .select("*")
        .in("status", ["pending", "accepted", "picked_up"]),
      supabase.from("riders").select("*"),
      supabase.from("zones").select("*"),
      supabase.from("hospitals").select("*"),
      supabase
        .from("wrong_rider_reports")
        .select("*")
        .order("timestamp", { ascending: false })
        .limit(10),
    ]);

    const riderMap = {};
    (riders || []).forEach((rider) => {
      riderMap[rider.id] = rider;
    });

    const hospitalMap = {};
    (hospitals || []).forEach((hospital) => {
      hospitalMap[hospital.id] = hospital;
    });

    const rideList = rides || [];
    const zonesList = zoneList || [];
    const reports = wrongReports || [];

    setRidersById(riderMap);
    setHospitalsById(hospitalMap);
    setActiveRides(rideList);
    setZones(zonesList);
    setStats({
      activeRides: rideList.filter((r) =>
        ["accepted", "picked_up"].includes(r.status),
      ).length,
      pendingRides: rideList.filter((r) => r.status === "pending").length,
      availableRiders: (riders || []).filter((r) => r.status === "available")
        .length,
      zonesUncovered: zonesList.filter(
        (z) => getZoneColor(z, riderMap) === "RED" || z.status === "red",
      ).length,
    });
    setAlerts(buildAlerts(zonesList, rideList, riderMap, reports));
  }, [buildAlerts]);

  useEffect(() => {
    refreshDashboard();

    const channel = supabase
      .channel("admin-overview")
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "rides" },
        () => refreshDashboard(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "riders" },
        () => refreshDashboard(),
      )
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "zones" },
        () => refreshDashboard(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "wrong_rider_reports" },
        (payload) => {
          const report = payload.new;
          if (!seenWrongRiderIds.current.has(report.id)) {
            seenWrongRiderIds.current.add(report.id);
            playWrongRiderAlert();
            setPriorityAlert({
              message: "Wrong rider report — immediate action required",
              rideId: report.ride_id,
            });
          }
          refreshDashboard();
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [refreshDashboard]);

  return (
    <div className="space-y-6">
      {priorityAlert && (
        <Card
          className="bg-emergency text-white border-emergency animate-pulse"
          role="alert"
          aria-live="assertive"
        >
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="flex gap-3">
              <AlertTriangle className="w-6 h-6 shrink-0" aria-hidden />
              <div>
                <p className="font-bold text-lg">Priority alert</p>
                <p className="text-sm opacity-95">{priorityAlert.message}</p>
                <p className="text-xs opacity-80 mt-1">
                  Ride ID: {priorityAlert.rideId}
                </p>
              </div>
            </div>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setPriorityAlert(null)}
              className="bg-white text-emergency hover:bg-emergency-light shrink-0"
            >
              Acknowledge
            </Button>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <AdminStatCard label="Active rides" value={stats.activeRides} />
        <AdminStatCard label="Pending rides" value={stats.pendingRides} />
        <AdminStatCard label="Available riders" value={stats.availableRiders} />
        <AdminStatCard label="Zones uncovered" value={stats.zonesUncovered} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <Card className="lg:col-span-2 overflow-hidden p-0">
          <div className="p-4 border-b border-border">
            <CardTitle>Live map — active rides</CardTitle>
          </div>
          <LoadScript googleMapsApiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
            <GoogleMap
              mapContainerStyle={mapContainerStyle}
              center={defaultCenter}
              zoom={12}
            >
              {activeRides.map((ride) => (
                <span key={ride.id}>
                  {ride.patient_lat && ride.patient_lng && (
                    <Marker
                      position={{ lat: ride.patient_lat, lng: ride.patient_lng }}
                      label="P"
                    />
                  )}
                  {ride.rider_id && ridersById[ride.rider_id]?.current_lat && (
                    <Marker
                      position={{
                        lat: ridersById[ride.rider_id].current_lat,
                        lng: ridersById[ride.rider_id].current_lng,
                      }}
                      label="R"
                      icon="http://maps.google.com/mapfiles/ms/icons/green-dot.png"
                    />
                  )}
                  {ride.hospital_id && hospitalsById[ride.hospital_id] && (
                    <Marker
                      position={{
                        lat: hospitalsById[ride.hospital_id].lat,
                        lng: hospitalsById[ride.hospital_id].lng,
                      }}
                      label="H"
                      icon="http://maps.google.com/mapfiles/ms/icons/blue-dot.png"
                    />
                  )}
                </span>
              ))}
            </GoogleMap>
          </LoadScript>
        </Card>

        <Card>
          <CardTitle className="mb-3">Alert feed</CardTitle>
          <div
            className="space-y-2 max-h-[420px] overflow-y-auto"
            aria-live="polite"
          >
            {alerts.length === 0 && (
              <p className="text-muted text-sm">No active alerts</p>
            )}
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={cn(
                  "p-3 rounded-lg border text-sm",
                  alertStyles[alert.type] || alertStyles.pending_request,
                )}
              >
                <p className="font-semibold">{alert.message}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <Card>
        <CardTitle className="mb-3">Zone coverage</CardTitle>
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-3">
          {zones.map((zone) => {
            const color = getZoneColor(zone, ridersById);
            const primaryName =
              ridersById[zone.primary_rider_id]?.full_name || "Unassigned";
            const backupName =
              ridersById[zone.backup_rider_id]?.full_name || "Unassigned";
            return (
              <div
                key={zone.id}
                className="p-3 rounded-card border border-border bg-surface"
              >
                <div className="flex items-center justify-between gap-2 mb-2">
                  <p className="font-semibold text-navy">{zone.name}</p>
                  <StatusPill status={zoneStatusKey[color]} />
                </div>
                <p className="text-sm text-muted">
                  Primary: {primaryName}
                  <br />
                  Backup: {backupName}
                </p>
              </div>
            );
          })}
          {zones.length === 0 && (
            <p className="text-muted col-span-full">No zones configured yet.</p>
          )}
        </div>
      </Card>
    </div>
  );
}
