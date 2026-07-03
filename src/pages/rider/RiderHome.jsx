import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { subscribeRiderPush } from "../../lib/pushNotifications";
import { haversineKm, estimateTravelMinutes } from "../../lib/geo";
import { useNavigate } from "react-router-dom";
import InstallPrompt from "../../components/InstallPrompt";

export default function RiderHome() {
  const [isOnDuty, setIsOnDuty] = useState(false);
  const [rideRequest, setRideRequest] = useState(null);
  const [riderId, setRiderId] = useState(null);
  const [riderLocation, setRiderLocation] = useState(null);
  const [zoneInfo, setZoneInfo] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(60);
  const [showRejectForm, setShowRejectForm] = useState(false);
  const [rejectReason, setRejectReason] = useState("");
  const [absenceDate, setAbsenceDate] = useState("");
  const [absenceReason, setAbsenceReason] = useState("");
  const [absenceMessage, setAbsenceMessage] = useState("");
  const countdownHandledRef = useRef(false);
  const rideRequestRef = useRef(null);
  const geoWatchRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    rideRequestRef.current = rideRequest;
  }, [rideRequest]);

  const getDispatchableRide = async (currentRiderId, zone) => {
    let query = supabase
      .from("rides")
      .select("*")
      .eq("status", "pending")
      .order("requested_at", { ascending: true });

    if (zone?.id) {
      query = query.eq("zone_id", zone.id);
    }

    const { data: rides, error } = await query;
    if (error || !rides?.length) return null;

    if (!zone?.id) return rides[0];

    for (const ride of rides) {
      const { data: rejections } = await supabase
        .from("ride_rejections")
        .select("rider_id")
        .eq("ride_id", ride.id);

      const rejectedRiderIds = (rejections || []).map((r) => r.rider_id);
      const primaryRejected = rejectedRiderIds.includes(zone.primary_rider_id);
      const backupRejected = rejectedRiderIds.includes(zone.backup_rider_id);

      if (currentRiderId === zone.primary_rider_id && !primaryRejected) {
        return ride;
      }

      if (
        currentRiderId === zone.backup_rider_id &&
        primaryRejected &&
        !backupRejected
      ) {
        return ride;
      }
    }

    return null;
  };

  const escalateAfterTimeout = async () => {
    if (!rideRequest || !riderId || countdownHandledRef.current) return;
    countdownHandledRef.current = true;

    await supabase.from("ride_rejections").insert({
      rider_id: riderId,
      ride_id: rideRequest.id,
      reason_given: "Timed out - no response within 60 seconds",
    });

    const { data: rider } = await supabase
      .from("riders")
      .select("warning_count")
      .eq("id", riderId)
      .maybeSingle();

    await supabase
      .from("riders")
      .update({ warning_count: (rider?.warning_count || 0) + 1 })
      .eq("id", riderId);

    const isBackup = zoneInfo?.backup_rider_id === riderId;
    if (isBackup && zoneInfo?.id) {
      await supabase
        .from("zones")
        .update({ status: "red" })
        .eq("id", zoneInfo.id);
    }

    setRideRequest(null);
    setShowRejectForm(false);
    setRejectReason("");
  };

  const submitRejection = async () => {
    if (!rejectReason.trim()) {
      alert("Please provide a reason for rejecting this emergency.");
      return;
    }
    if (!rideRequest || !riderId) return;

    countdownHandledRef.current = true;

    await supabase.from("ride_rejections").insert({
      rider_id: riderId,
      ride_id: rideRequest.id,
      reason_given: rejectReason.trim(),
    });

    const { data: rider } = await supabase
      .from("riders")
      .select("warning_count")
      .eq("id", riderId)
      .maybeSingle();

    await supabase
      .from("riders")
      .update({ warning_count: (rider?.warning_count || 0) + 1 })
      .eq("id", riderId);

    setRideRequest(null);
    setShowRejectForm(false);
    setRejectReason("");
  };

  useEffect(() => {
    const getRider = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError || !user) return;

      const { data: rider, error: riderError } = await supabase
        .from("riders")
        .select("id, zone_id, status")
        .eq("id", user.id)
        .maybeSingle();

      if (riderError || !rider) {
        alert("Rider profile not found. Please contact MedEvac support.");
        return;
      }

      setRiderId(rider.id);
      setIsOnDuty(rider.status === "available" || rider.status === "on_trip");

      if (rider.zone_id) {
        const { data: zone } = await supabase
          .from("zones")
          .select("id, primary_rider_id, backup_rider_id, status, name")
          .eq("id", rider.zone_id)
          .maybeSingle();
        setZoneInfo(zone || null);
      }
    };
    getRider();
  }, []);

  const startGpsBroadcast = useCallback(() => {
    if (!navigator.geolocation || !riderId) return;

    geoWatchRef.current = navigator.geolocation.watchPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setRiderLocation({ lat, lng });
        supabase
          .from("riders")
          .update({ current_lat: lat, current_lng: lng })
          .eq("id", riderId);
      },
      () => {},
      { enableHighAccuracy: true, maximumAge: 5000 },
    );
  }, [riderId]);

  const stopGpsBroadcast = useCallback(() => {
    if (geoWatchRef.current != null) {
      navigator.geolocation.clearWatch(geoWatchRef.current);
      geoWatchRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isOnDuty && riderId) {
      startGpsBroadcast();
    } else {
      stopGpsBroadcast();
    }
    return stopGpsBroadcast;
  }, [isOnDuty, riderId, startGpsBroadcast, stopGpsBroadcast]);

  useEffect(() => {
    if (!isOnDuty || !riderId) return;

    const assignRideIfAvailable = async () => {
      if (rideRequestRef.current) return;
      const ride = await getDispatchableRide(riderId, zoneInfo);
      if (ride) setRideRequest(ride);
    };

    assignRideIfAvailable();

    const ridesChannel = supabase
      .channel(`rider-pending-rides-${riderId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "rides" },
        () => assignRideIfAvailable(),
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "rides" },
        () => assignRideIfAvailable(),
      )
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "ride_rejections" },
        () => assignRideIfAvailable(),
      )
      .subscribe();

    return () => {
      supabase.removeChannel(ridesChannel);
    };
  }, [isOnDuty, riderId, zoneInfo]);

  useEffect(() => {
    if (!rideRequest) return;

    try {
      const ctx = new AudioContext();
      const playTone = (freq, start, duration) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.frequency.value = freq;
        gain.gain.value = 0.5;
        osc.start(start);
        osc.stop(start + duration);
      };
      playTone(880, 0, 0.2);
      playTone(1100, 0.25, 0.2);
      playTone(880, 0.5, 0.25);
    } catch {
      // Audio unavailable
    }

    countdownHandledRef.current = false;
    setSecondsLeft(60);
    setShowRejectForm(false);
    setRejectReason("");

    const countdownInterval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const timeoutTimer = setTimeout(escalateAfterTimeout, 60000);

    return () => {
      clearInterval(countdownInterval);
      clearTimeout(timeoutTimer);
    };
  }, [rideRequest?.id]);

  const acceptRide = async () => {
    if (!rideRequest) return;

    const { error } = await supabase
      .from("rides")
      .update({
        rider_id: riderId,
        status: "accepted",
        accepted_at: new Date().toISOString(),
      })
      .eq("id", rideRequest.id);

    if (error) {
      alert("Error: " + error.message);
    } else {
      countdownHandledRef.current = true;
      navigate(`/rider/active-ride/${rideRequest.id}`);
    }
  };

  const handleDutyToggle = async () => {
    if (!riderId) return;

    const goingOnDuty = !isOnDuty;

    if (goingOnDuty) {
      await subscribeRiderPush(riderId);
      await supabase
        .from("riders")
        .update({ status: "available" })
        .eq("id", riderId);
      setIsOnDuty(true);
      return;
    }

    stopGpsBroadcast();
    await supabase
      .from("riders")
      .update({ status: "unavailable" })
      .eq("id", riderId);
    setIsOnDuty(false);
  };

  const submitAbsence = async (e) => {
    e.preventDefault();
    setAbsenceMessage("");

    if (!absenceDate || !absenceReason.trim()) {
      setAbsenceMessage("Shift date and reason are required.");
      return;
    }

    const shiftDate = new Date(absenceDate);
    const hoursUntil =
      (shiftDate.getTime() - Date.now()) / (1000 * 60 * 60);
    if (hoursUntil < 24) {
      setAbsenceMessage(
        "Absence must be reported at least 24 hours in advance.",
      );
      return;
    }

    const { error } = await supabase.from("rider_absences").insert({
      rider_id: riderId,
      shift_date: absenceDate,
      reason: absenceReason.trim(),
    });

    if (error) {
      setAbsenceMessage("Could not submit absence. Please try again.");
      return;
    }

    setAbsenceMessage("Absence reported successfully.");
    setAbsenceDate("");
    setAbsenceReason("");
  };

  const requestDistance =
    rideRequest?.patient_lat && riderLocation
      ? haversineKm(
          riderLocation.lat,
          riderLocation.lng,
          rideRequest.patient_lat,
          rideRequest.patient_lng,
        )
      : null;

  const requestEta =
    requestDistance != null
      ? estimateTravelMinutes(requestDistance)
      : null;

  return (
    <div className="min-h-screen bg-gray-100 p-4 pb-24">
      <InstallPrompt />
      <div className="bg-white rounded-lg p-6 max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-center text-[#1A1A2E]">
          Rider Dashboard
        </h1>
        {zoneInfo?.name && (
          <p className="text-center text-gray-600 mt-1">Zone: {zoneInfo.name}</p>
        )}

        <div className="mt-6 flex justify-between items-center">
          <span className="font-semibold">Shift:</span>
          <button
            onClick={handleDutyToggle}
            className={`px-6 py-3 rounded font-bold min-h-[48px] ${
              isOnDuty
                ? "bg-[#1E8449] text-white"
                : "bg-gray-400 text-white"
            }`}
          >
            {isOnDuty ? "ON DUTY" : "GO ON DUTY"}
          </button>
        </div>

        {rideRequest && isOnDuty && (
          <div className="mt-6 border-2 border-[#C0392B] rounded-lg p-4 bg-red-50">
            <h2 className="text-xl font-bold text-[#C0392B]">
              EMERGENCY REQUEST!
            </h2>
            <p className="text-lg font-semibold text-red-700 mt-2">
              {secondsLeft}s to respond
            </p>
            {rideRequest.landmark_note && (
              <p className="font-bold mt-2 text-lg">
                Landmark: {rideRequest.landmark_note}
              </p>
            )}
            {requestDistance != null && (
              <p className="mt-2">
                Distance: {requestDistance.toFixed(1)} km · ETA: ~{requestEta}{" "}
                min
              </p>
            )}
            {rideRequest.patient_lat && rideRequest.patient_lng && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${rideRequest.patient_lat},${rideRequest.patient_lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block mt-2 text-blue-700 underline text-sm"
              >
                Preview patient location on map
              </a>
            )}

            {!showRejectForm ? (
              <div className="flex gap-3 mt-4">
                <button
                  onClick={acceptRide}
                  className="bg-[#1E8449] text-white px-6 rounded font-bold flex-1 min-h-[64px] text-lg"
                >
                  ACCEPT
                </button>
                <button
                  onClick={() => setShowRejectForm(true)}
                  className="bg-gray-500 text-white px-4 rounded flex-1 min-h-[48px]"
                >
                  REJECT
                </button>
              </div>
            ) : (
              <div className="mt-4">
                <label className="block font-medium mb-1">
                  Reason for rejecting (required)
                </label>
                <textarea
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  className="w-full border rounded p-2 min-h-[80px]"
                  placeholder="e.g. Vehicle breakdown, already on another trip..."
                />
                <div className="flex gap-2 mt-2">
                  <button
                    onClick={submitRejection}
                    className="flex-1 bg-gray-700 text-white py-3 rounded font-bold min-h-[48px]"
                  >
                    Submit Rejection
                  </button>
                  <button
                    onClick={() => setShowRejectForm(false)}
                    className="flex-1 bg-gray-300 py-3 rounded min-h-[48px]"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {isOnDuty && !rideRequest && (
          <p className="text-center text-gray-500 mt-6">
            Waiting for emergency requests...
          </p>
        )}
        {!isOnDuty && (
          <p className="text-center text-gray-500 mt-6">
            Go on duty to receive requests.
          </p>
        )}

        <form onSubmit={submitAbsence} className="mt-8 border-t pt-6">
          <h3 className="font-bold mb-2">Report Unavailability for Upcoming Shift</h3>
          <input
            type="date"
            value={absenceDate}
            onChange={(e) => setAbsenceDate(e.target.value)}
            className="w-full border rounded p-2 mb-2"
            required
          />
          <textarea
            value={absenceReason}
            onChange={(e) => setAbsenceReason(e.target.value)}
            className="w-full border rounded p-2 min-h-[60px] mb-2"
            placeholder="Reason (required)"
            required
          />
          <button
            type="submit"
            className="w-full bg-slate-700 text-white py-2 rounded font-bold"
          >
            Submit Absence
          </button>
          {absenceMessage && (
            <p className="text-sm mt-2 text-gray-700">{absenceMessage}</p>
          )}
        </form>
      </div>
    </div>
  );
}
