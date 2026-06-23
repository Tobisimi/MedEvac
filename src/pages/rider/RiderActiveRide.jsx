import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

export default function RiderActiveRide() {
  const { rideId } = useParams();
  const navigate = useNavigate();
  const [ride, setRide] = useState(null);
  const [loading, setLoading] = useState(false);

  const fetchRide = async () => {
    const { data } = await supabase
      .from("rides")
      .select("*")
      .eq("id", rideId)
      .single();
    setRide(data);
  };

  useEffect(() => {
    fetchRide();

    // Subscribe to realtime changes for this ride
    const subscription = supabase
      .channel(`ride-${rideId}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "rides",
          filter: `id=eq.${rideId}`,
        },
        (payload) => {
          setRide(payload.new);
          if (payload.new.status === "dropped_off") {
            alert("Ride completed!");
            navigate("/rider/home");
          }
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(subscription);
    };
  }, [rideId, navigate]);

  const updateStatus = async (status) => {
    setLoading(true);
    const updateData = { status };
    if (status === "picked_up")
      updateData.picked_up_at = new Date().toISOString();
    if (status === "dropped_off")
      updateData.dropped_off_at = new Date().toISOString();

    const { error } = await supabase
      .from("rides")
      .update(updateData)
      .eq("id", rideId);
    if (error) {
      alert(error.message);
    } else {
      // Manually update local state to reflect immediately
      setRide((prev) => ({ ...prev, ...updateData }));
      if (status === "dropped_off") {
        navigate("/rider/home");
      }
    }
    setLoading(false);
  };

  if (!ride) return <div className="p-4">Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-100 p-4">
      <div className="bg-white rounded-lg p-6 max-w-md mx-auto">
        <h1 className="text-xl font-bold">Active Ride</h1>
        <p className="mt-2">Ride ID: {ride.id}</p>
        <p>
          Status: <span className="font-bold">{ride.status}</span>
        </p>

        <div className="mt-6 space-y-3">
          {ride.status === "accepted" && (
            <button
              onClick={() => updateStatus("picked_up")}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-2 rounded font-bold"
            >
              {loading ? "Updating..." : "PATIENT PICKED UP"}
            </button>
          )}
          {ride.status === "picked_up" && (
            <button
              onClick={() => updateStatus("dropped_off")}
              disabled={loading}
              className="w-full bg-green-600 text-white py-2 rounded font-bold"
            >
              {loading ? "Updating..." : "PATIENT DROPPED OFF"}
            </button>
          )}
          {(ride.status === "dropped_off" || ride.status === "cancelled") && (
            <p className="text-center text-gray-500">This ride is complete.</p>
          )}
        </div>
      </div>
    </div>
  );
}
