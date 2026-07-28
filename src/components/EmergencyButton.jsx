import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2, MapPin } from "lucide-react";
import { supabase } from "../lib/supabase";
import { dispatchRiderPush } from "../lib/pushNotifications";
import { createRide } from "../lib/createRide";
import { resolveZoneAndHospital } from "../lib/geo";
import { useToast } from "../context/ToastContext";
import Button from "./ui/Button";
import Card from "./ui/Card";
import Input from "./ui/Input";

export default function EmergencyButton() {
  const [phase, setPhase] = useState("idle");
  const [loading, setLoading] = useState(false);
  const [landmark, setLandmark] = useState("");
  const [rideId, setRideId] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const submittingRef = useRef(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const getLocation = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) reject(new Error("Geolocation not supported"));
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      });
    });

  const ensurePatientProfile = async (user) => {
    const { data: existingPatient } = await supabase
      .from("patients")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();

    if (existingPatient) return true;

    const { error } = await supabase.from("patients").upsert({
      id: user.id,
      full_name: user.email?.split("@")[0] || "Patient",
      phone_number: "0000000000",
    });

    if (error) {
      toast(
        `Your patient profile could not be saved: ${error.message}. Please try again or contact support.`,
        "error",
      );
      return false;
    }
    return true;
  };

  const handleEmergencyPress = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      toast("Please log in first so we know who needs help.", "warning");
      navigate("/patient/login");
      return;
    }

    setLoading(true);
    setPhase("finding");

    try {
      const pos = await getLocation();
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;

      const profileOk = await ensurePatientProfile(user);
      if (!profileOk) {
        setPhase("idle");
        setLoading(false);
        return;
      }

      const { zone, hospital } = await resolveZoneAndHospital(
        supabase,
        lat,
        lng,
      );

      const ridePayload = {
        patient_id: user.id,
        patient_lat: lat,
        patient_lng: lng,
        status: "pending",
        requested_at: new Date().toISOString(),
      };
      if (zone?.id) ridePayload.zone_id = zone.id;
      if (hospital?.id) ridePayload.hospital_id = hospital.id;

      const { data: ride, error } = await createRide(supabase, ridePayload);
      if (error || !ride?.id) {
        toast(
          `Could not create emergency ride: ${error?.message || "Unknown error"}. Please try again.`,
          "error",
        );
        setPhase("idle");
        setLoading(false);
        return;
      }

      if (zone?.id) {
        await dispatchRiderPush(ride.id, zone.id);
      }

      setRideId(ride.id);
      setPhase("landmark");
      setSecondsLeft(30);
      submittingRef.current = false;
    } catch (err) {
      toast("Could not get location: " + (err.message || err), "error");
      setPhase("idle");
    }
    setLoading(false);
  };

  const finishLandmarkStep = async () => {
    if (!rideId || submittingRef.current) return;
    submittingRef.current = true;
    setLoading(true);

    await supabase
      .from("rides")
      .update({ landmark_note: landmark.trim() || null })
      .eq("id", rideId);

    navigate(`/patient/ride-tracking/${rideId}`);
    setLoading(false);
  };

  useEffect(() => {
    if (phase !== "landmark" || !rideId) return;

    const countdownInterval = setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);

    const autoSubmitTimer = setTimeout(() => {
      if (!submittingRef.current) finishLandmarkStep();
    }, 30000);

    return () => {
      clearInterval(countdownInterval);
      clearTimeout(autoSubmitTimer);
    };
  }, [phase, rideId]);

  if (phase === "finding") {
    return (
      <Card
        className="bg-emergency text-white text-center py-8"
        aria-live="polite"
      >
        <Loader2 className="w-8 h-8 animate-spin mx-auto mb-3" aria-hidden />
        <p className="text-xl font-bold">Finding your rider...</p>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {phase === "idle" && (
        <Button
          onClick={handleEmergencyPress}
          disabled={loading}
          variant="emergency"
          size="lg"
          loading={loading}
          className="w-full text-2xl"
        >
          GET HELP NOW
        </Button>
      )}

      {phase === "landmark" && (
        <Card>
          <p className="text-success font-semibold mb-3">
            Help is on the way. Add a landmark so your rider can find you.
          </p>
          <Input
            label="Landmark (optional)"
            type="text"
            placeholder="e.g. Blue gate near the filling station"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            hint={`Auto-submitting in ${secondsLeft}s`}
          />
          <Button
            onClick={finishLandmarkStep}
            disabled={loading}
            variant="success"
            size="block"
            loading={loading}
            className="mt-4"
          >
            <MapPin className="w-4 h-4" aria-hidden />
            Submit Emergency
          </Button>
        </Card>
      )}
    </div>
  );
}
