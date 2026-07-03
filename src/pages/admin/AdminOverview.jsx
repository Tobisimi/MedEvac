import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { GoogleMap, LoadScript, Marker } from "@react-google-maps/api";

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

const zoneColorClasses = {
  GREEN: "bg-green-100 border-green-600 text-green-800",
  YELLOW: "bg-amber-100 border-amber-600 text-amber-800",
  RED: "bg-red-100 border-red-600 text-red-800",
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
          message: "WRONG RIDER REPORT — immediate action required",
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
            message: `Zone ${zone.name} is UNCOVERED`,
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
            message: "Unanswered emergency request waiting for rider",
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
              message: "WRONG RIDER REPORT — immediate action required",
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
        <div className="bg-red-600 text-white p-4 rounded-lg animate-pulse flex justify-between items-center">
          <div>
            <p className="font-bold text-lg">🚨 PRIORITY ALERT</p>
            <p>{priorityAlert.message}</p>
            <p className="text-sm opacity-90">Ride: {priorityAlert.rideId}</p>
          </div>
          <button
            onClick={() => setPriorityAlert(null)}
            className="bg-white text-red-600 px-4 py-2 rounded font-bold"
          >
            Acknowledge
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard label="Active Rides" value={stats.activeRides} />
        <StatCard label="Pending Rides" value={stats.pendingRides} />
        <StatCard label="Available Riders" value={stats.availableRiders} />
        <StatCard label="Zones Uncovered" value={stats.zonesUncovered} />
      </div>

      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white rounded-lg shadow p-4">
          <h2 className="font-bold text-lg mb-3">Live Map — Active Rides</h2>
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
        </div>

        <div className="bg-white rounded-lg shadow p-4">
          <h2 className="font-bold text-lg mb-3">Alert Feed</h2>
          <div className="space-y-2 max-h-[420px] overflow-y-auto">
            {alerts.length === 0 && (
              <p className="text-gray-500 text-sm">No active alerts</p>
            )}
            {alerts.map((alert) => (
              <div
                key={alert.id}
                className={`p-3 rounded border text-sm ${
                  alert.type === "wrong_rider"
                    ? "bg-red-50 border-red-500 text-red-800"
                    : alert.type === "uncovered_zone"
                      ? "bg-amber-50 border-amber-500"
                      : "bg-gray-50 border-gray-200"
                }`}
              >
                <p className="font-semibold">{alert.message}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow p-4">
        <h2 className="font-bold text-lg mb-3">Zone Coverage</h2>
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
                className={`p-3 rounded border-2 ${zoneColorClasses[color]}`}
              >
                <p className="font-bold">{zone.name}</p>
                <p className="text-sm mt-1">
                  {color} — Primary: {primaryName} | Backup: {backupName}
                </p>
              </div>
            );
          })}
          {zones.length === 0 && (
            <p className="text-gray-500">No zones configured yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="bg-white rounded-lg shadow p-4">
      <p className="text-sm text-gray-500">{label}</p>
      <p className="text-3xl font-bold text-[#1A1A2E]">{value}</p>
    </div>
  );
}
