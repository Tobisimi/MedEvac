import { useState, useEffect, useRef, useCallback } from "react";
import { supabase } from "../../lib/supabase";
import { subscribeRiderPush } from "../../lib/pushNotifications";
import { haversineKm, estimateTravelMinutes } from "../../lib/geo";
import { useNavigate } from "react-router-dom";
import InstallPrompt from "../../components/InstallPrompt";
import PageHeader from "../../components/layout/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardTitle } from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import Textarea from "../../components/ui/Textarea";
import StatusPill from "../../components/ui/StatusPill";
import { useToast } from "../../context/ToastContext";
import { MapPin, Clock } from "lucide-react";
import { cn } from "../../lib/cn";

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
  const { toast } = useToast();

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
      toast("Please provide a reason for rejecting this emergency.", "warning");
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
        toast(
          "Rider profile not found. Please contact MedEvac support.",
          "error",
        );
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
  }, [toast]);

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
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: 10000,
      },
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
      toast(`Error: ${error.message}`, "error");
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

  const dutyStatus = isOnDuty ? "available" : "unavailable";

  return (
    <div className="page-shell">
      <InstallPrompt />
      <PageHeader
        variant="navy"
        title="Rider dashboard"
        subtitle={zoneInfo?.name ? `Zone: ${zoneInfo.name}` : "Emergency response"}
      />

      <div className="page-main space-y-4">
        <Card>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-sm text-muted mb-1">Shift status</p>
              <StatusPill status={dutyStatus} />
            </div>
            <Button
              variant={isOnDuty ? "success" : "primary"}
              size="lg"
              className="w-full sm:w-auto min-w-[180px]"
              onClick={handleDutyToggle}
            >
              {isOnDuty ? "On duty" : "Go on duty"}
            </Button>
          </div>
        </Card>

        {rideRequest && isOnDuty && (
          <Card className="border-2 border-emergency bg-emergency-light/40">
            <div className="flex items-start justify-between gap-3 mb-3">
              <CardTitle className="text-emergency-dark">
                Emergency request
              </CardTitle>
              <StatusPill status="pending" />
            </div>

            <div
              className={cn(
                "flex items-center gap-2 text-2xl font-bold text-emergency-dark mb-3",
                secondsLeft <= 15 && "animate-pulse",
              )}
            >
              <Clock className="w-6 h-6 shrink-0" aria-hidden />
              <span>{secondsLeft}s to respond</span>
            </div>

            {rideRequest.landmark_note && (
              <p className="font-semibold text-navy flex items-start gap-2">
                <MapPin className="w-4 h-4 mt-1 shrink-0 text-emergency" aria-hidden />
                {rideRequest.landmark_note}
              </p>
            )}

            {requestDistance != null && (
              <p className="text-sm text-muted mt-2">
                Distance: {requestDistance.toFixed(1)} km · ETA: ~{requestEta} min
              </p>
            )}

            {rideRequest.patient_lat && rideRequest.patient_lng && (
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${rideRequest.patient_lat},${rideRequest.patient_lng}`}
                target="_blank"
                rel="noreferrer"
                className="inline-block mt-2 text-sm text-info font-medium hover:underline"
              >
                Preview patient location on map
              </a>
            )}

            {!showRejectForm ? (
              <div className="flex flex-col sm:flex-row gap-3 mt-4">
                <Button
                  variant="success"
                  size="lg"
                  className="flex-1 min-h-emergency"
                  onClick={acceptRide}
                >
                  Accept
                </Button>
                <Button
                  variant="secondary"
                  size="md"
                  className="flex-1"
                  onClick={() => setShowRejectForm(true)}
                >
                  Reject
                </Button>
              </div>
            ) : (
              <div className="mt-4 space-y-3">
                <Textarea
                  label="Reason for rejecting (required)"
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="e.g. Vehicle breakdown, already on another trip..."
                />
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="md"
                    className="flex-1"
                    onClick={submitRejection}
                  >
                    Submit rejection
                  </Button>
                  <Button
                    variant="ghost"
                    size="md"
                    className="flex-1"
                    onClick={() => setShowRejectForm(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            )}
          </Card>
        )}

        {isOnDuty && !rideRequest && (
          <Card className="text-center">
            <p className="text-muted">Waiting for emergency requests...</p>
          </Card>
        )}

        {!isOnDuty && (
          <Card className="text-center">
            <p className="text-muted">Go on duty to receive requests.</p>
          </Card>
        )}

        <Card>
          <CardTitle className="mb-4">
            Report unavailability for upcoming shift
          </CardTitle>
          <form onSubmit={submitAbsence} className="space-y-3">
            <Input
              label="Shift date"
              type="date"
              required
              value={absenceDate}
              onChange={(e) => setAbsenceDate(e.target.value)}
            />
            <Textarea
              label="Reason"
              required
              value={absenceReason}
              onChange={(e) => setAbsenceReason(e.target.value)}
              placeholder="Reason for absence"
            />
            <Button type="submit" variant="primary" size="block">
              Submit absence
            </Button>
            {absenceMessage && (
              <p
                className={cn(
                  "text-sm",
                  absenceMessage.includes("successfully")
                    ? "text-success"
                    : "text-emergency",
                )}
                role="status"
              >
                {absenceMessage}
              </p>
            )}
          </form>
        </Card>
      </div>
    </div>
  );
}
