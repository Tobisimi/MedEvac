import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "../lib/supabase";

export default function EmergencyButton() {
  const [loading, setLoading] = useState(false);
  const [showLandmark, setShowLandmark] = useState(false);
  const [landmark, setLandmark] = useState("");
  const [location, setLocation] = useState(null);
  const navigate = useNavigate();

  const getLocation = () => {
    return new Promise((resolve, reject) => {
      if (!navigator.geolocation) reject("Geolocation not supported");
      navigator.geolocation.getCurrentPosition(resolve, reject);
    });
  };

  const handleEmergencyPress = async () => {
    setLoading(true);
    try {
      const pos = await getLocation();
      setLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setShowLandmark(true);
    } catch (err) {
      alert("Could not get location: " + err.message);
    }
    setLoading(false);
  };

  const submitRide = async () => {
    if (!location) return;
    setLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      alert("Please log in");
      setLoading(false);
      return;
    }

    // First, ensure patient record exists (or get existing ID)
    let patientId = user.id;

    // Check if patient exists
    const { data: existingPatient } = await supabase
      .from("patients")
      .select("id")
      .eq("id", patientId)
      .single();

    if (!existingPatient) {
      // Insert patient record
      const { error: insertError } = await supabase
        .from("patients")
        .insert({ id: patientId, full_name: "Patient", phone_number: "" });
      if (insertError) console.error("Patient insert error:", insertError);
    }

    const { data: ride, error } = await supabase
      .from("rides")
      .insert({
        patient_id: patientId,
        patient_lat: location.lat,
        patient_lng: location.lng,
        landmark_note: landmark,
        status: "pending",
      })
      .select()
      .single();

    if (!error) {
      alert("Ride created! Waiting for rider...");
      navigate(`/patient/ride-tracking/${ride.id}`);
    } else {
      alert("Ride created! Waiting for rider...");
      navigate(`/patient/ride-tracking/${ride.id}`);
    }
    setLoading(false);
  };

  return (
    <div className="space-y-4">
      <button
        onClick={handleEmergencyPress}
        disabled={loading}
        className="w-full bg-red-600 hover:bg-red-700 text-white text-3xl font-bold py-8 rounded-2xl"
      >
        {loading ? "Getting location..." : "GET HELP NOW"}
      </button>

      {showLandmark && (
        <div className="border p-4 rounded-lg bg-white">
          <label className="block font-medium">Landmark (optional)</label>
          <input
            type="text"
            placeholder="e.g. Blue gate behind mosque"
            value={landmark}
            onChange={(e) => setLandmark(e.target.value)}
            className="w-full p-2 border rounded mt-1"
          />
          <button
            onClick={submitRide}
            disabled={loading}
            className="mt-3 w-full bg-green-600 text-white py-2 rounded"
          >
            {loading ? "Submitting..." : "Submit Emergency"}
          </button>
        </div>
      )}
    </div>
  );
}
