import { useState, useEffect } from "react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";

export default function RiderHome() {
  const [isOnDuty, setIsOnDuty] = useState(false);
  const [rideRequest, setRideRequest] = useState(null);
  const [riderId, setRiderId] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const getRider = async () => {
      const {
        data: { user },
        error: userError,
      } = await supabase.auth.getUser();
      if (userError) {
        console.error("Auth error:", userError);
        return;
      }
      if (!user) {
        console.log("No user logged in");
        return;
      }
      console.log("Logged in rider email:", user.email);

      const { data: rider, error: riderError } = await supabase
        .from("riders")
        .select("id")
        .eq("phone_number", user.email)
        .single();

      if (riderError) {
        console.error("Error fetching rider:", riderError);
        alert("Rider not found. Check console.");
        return;
      }
      if (rider) {
        console.log("Rider ID found:", rider.id);
        setRiderId(rider.id);
      }
    };
    getRider();
  }, []);

  // Poll for pending rides
  useEffect(() => {
    if (!isOnDuty || !riderId) return;

    const interval = setInterval(async () => {
      const { data, error } = await supabase
        .from("rides")
        .select("*")
        .eq("status", "pending")
        .order("requested_at", { ascending: true })
        .limit(1);

      if (error) console.error("Poll error:", error);
      if (data && data.length > 0) {
        console.log("Found pending ride:", data[0]);
        setRideRequest(data[0]);
        clearInterval(interval);
      }
    }, 5000);

    return () => clearInterval(interval);
  }, [isOnDuty, riderId]);

  const acceptRide = async () => {
    if (!rideRequest) return;

    const { error } = await supabase
      .from("rides")
      .update({
        rider_id: riderId,
        status: "accepted",
        accepted_at: new Date(),
      })
      .eq("id", rideRequest.id);

    if (error) {
      console.error("Accept error:", error);
      alert("Error: " + error.message);
    } else {
      alert("Ride accepted!");
      navigate(`/rider/active-ride/${rideRequest.id}`);
    }
  };

  const rejectRide = () => {
    setRideRequest(null);
  };

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="bg-white rounded-lg p-6 max-w-md mx-auto">
        <h1 className="text-2xl font-bold text-center">Rider Dashboard</h1>
        <div className="mt-6 flex justify-between items-center">
          <span className="font-semibold">Status:</span>
          <button
            onClick={() => setIsOnDuty(!isOnDuty)}
            className={`px-4 py-2 rounded font-bold ${isOnDuty ? "bg-green-600 text-white" : "bg-gray-400 text-white"}`}
          >
            {isOnDuty ? "ON DUTY" : "OFF DUTY"}
          </button>
        </div>

        {rideRequest && isOnDuty && (
          <div className="mt-6 border-2 border-red-500 rounded-lg p-4 bg-red-50">
            <h2 className="text-xl font-bold text-red-600">
              EMERGENCY REQUEST!
            </h2>
            <p>
              Location: {rideRequest.patient_lat}, {rideRequest.patient_lng}
            </p>
            {rideRequest.landmark_note && (
              <p>Landmark: {rideRequest.landmark_note}</p>
            )}
            <div className="flex gap-4 mt-4">
              <button
                onClick={acceptRide}
                className="bg-green-600 text-white px-6 py-2 rounded font-bold flex-1"
              >
                ACCEPT
              </button>
              <button
                onClick={rejectRide}
                className="bg-gray-400 text-white px-6 py-2 rounded flex-1"
              >
                REJECT
              </button>
            </div>
          </div>
        )}

        {isOnDuty && !rideRequest && (
          <p className="text-center text-gray-500 mt-6">
            Waiting for requests...
          </p>
        )}
        {!isOnDuty && (
          <p className="text-center text-gray-500 mt-6">
            Go on duty to receive requests.
          </p>
        )}
      </div>
    </div>
  );
}
