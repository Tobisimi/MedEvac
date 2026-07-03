import { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { dispatchRiderPush } from "../lib/pushNotifications";
import { createRide } from "../lib/createRide";
import { resolveZoneAndHospital } from "../lib/geo";

export default function EmergencyButton() {
  const [phase, setPhase] = useState("idle");
  const [loading, setLoading] = useState(false);
  const [landmark, setLandmark] = useState("");
  const [rideId, setRideId] = useState(null);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const submittingRef = useRef(false);
  const navigate = useNavigate();

  const getLocation = () =>
    new Promise((resolve, reject) => {
      if (!navigator.geolocation) reject(new Error("Geolocation not supported"));
      navigator.geolocation.getCurrentPosition(resolve, reject, {
        enableHighAccuracy: true,
        timeout: 15000,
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
      alert(
        `Your patient profile could not be saved: ${error.message}. Run supabase_schema.sql in Supabase SQL Editor.`,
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
      alert("Please log in first so we know who needs help.");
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
        alert(
          `Could not create emergency ride: ${error?.message || "Unknown error"}. Run supabase_schema.sql in Supabase if tables are missing.`,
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
      alert("Could not get location: " + (err.message || err));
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
      <div className="w-full bg-red-600 text-white text-xl font-bold py-8 rounded-2xl text-center">
        Finding your rider...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {phase === "idle" && (
        <button
          onClick={handleEmergencyPress}
          disabled={loading}
          className="w-full bg-[#C0392B] hover:bg-red-700 text-white text-3xl font-bold py-8 rounded-2xl min-h-[64px]"
        >
          GET HELP NOW
        </button>
      )}

      {phase === "landmark" && (
        <div className="border p-4 rounded-lg bg-white">
          <p className="text-green-700 font-semibold mb-2">
            Help is on the way. Add a landmark so your rider can find you.
          </p>
          <label className="block font-medium">
            Add a landmark to help your rider find you (optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Blue gate near the filling station"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            className="w-full p-2 border rounded mt-1"
          />
          <p className="text-sm text-gray-600 mt-2">
            Auto-submitting in {secondsLeft}s
          </p>
          <button
            onClick={finishLandmarkStep}
            disabled={loading}
            className="mt-3 w-full bg-[#1E8449] text-white py-3 rounded font-bold min-h-[48px]"
          >
            {loading ? "Submitting..." : "Submit Emergency"}
          </button>
        </div>
      )}
    </div>
  );
}
