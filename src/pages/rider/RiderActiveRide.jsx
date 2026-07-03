import { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { notifyHospital } from "../../lib/notifyHospital";
import {
  GoogleMap,
  LoadScript,
  Marker,
  DirectionsRenderer,
} from "@react-google-maps/api";

export default function RiderActiveRide() {
  const { rideId } = useParams();
  const navigate = useNavigate();
  const [ride, setRide] = useState(null);
  const [patient, setPatient] = useState(null);
  const [hospital, setHospital] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [directions, setDirections] = useState(null);
  const [riderId, setRiderId] = useState(null);

  const fetchRide = async () => {
    const { data } = await supabase
      .from("rides")
      .select("*")
      .eq("id", rideId)
      .maybeSingle();
    setRide(data);

    if (data?.hospital_id) {
      const { data: hospitalData } = await supabase
        .from("hospitals")
        .select("*")
        .eq("id", data.hospital_id)
        .maybeSingle();
      setHospital(hospitalData || null);
    }

    if (data?.patient_id && data.created_by_operator) {
      const { data: patientData } = await supabase
        .from("patients")
        .select("phone_number")
        .eq("id", data.patient_id)
        .maybeSingle();
      setPatient(patientData || null);
    } else {
      setPatient(null);
    }
  };

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) setRiderId(user.id);
    });
    fetchRide();
  }, [rideId]);

  useEffect(() => {
    const fetchMessages = async () => {
      const { data } = await supabase
        .from("messages")
        .select("*")
        .eq("ride_id", rideId)
        .order("sent_at", { ascending: true });
      if (data) setMessages(data);
    };
    fetchMessages();

    const rideChannel = supabase
      .channel(`rider-ride-${rideId}`)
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
            navigate("/rider");
          }
          if (payload.new.status === "cancelled") {
            alert("Ride was cancelled.");
            navigate("/rider");
          }
        },
      )
      .subscribe();

    const messagesChannel = supabase
      .channel(`rider-messages-${rideId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `ride_id=eq.${rideId}`,
        },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((msg) => msg.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rideChannel);
      supabase.removeChannel(messagesChannel);
    };
  }, [rideId, navigate]);

  useEffect(() => {
    if (!ride || !window.google?.maps) return;

    const origin =
      ride.status === "picked_up" && hospital
        ? { lat: ride.patient_lat, lng: ride.patient_lng }
        : null;
    const destination =
      ride.status === "picked_up" && hospital
        ? { lat: hospital.lat, lng: hospital.lng }
        : ride.patient_lat
          ? { lat: ride.patient_lat, lng: ride.patient_lng }
          : null;

    if (!destination) return;

    const directionsService = new google.maps.DirectionsService();
    directionsService.route(
      {
        origin: origin || destination,
        destination,
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (status === "OK") setDirections(result);
      },
    );
  }, [ride, hospital]);

  const sendMessage = async () => {
    if (!newMessage.trim() || ride?.status === "cancelled") return;

    const { error } = await supabase.from("messages").insert({
      ride_id: rideId,
      sender_role: "rider",
      content: newMessage.trim(),
    });
    if (!error) setNewMessage("");
  };

  const updateStatus = async (status) => {
    setLoading(true);
    const updateData = { status };
    if (status === "picked_up") {
      updateData.picked_up_at = new Date().toISOString();
    }
    if (status === "dropped_off") {
      updateData.dropped_off_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("rides")
      .update(updateData)
      .eq("id", rideId);

    if (error) {
      alert(error.message);
      setLoading(false);
      return;
    }

    setRide((prev) => ({ ...prev, ...updateData }));

    if (status === "picked_up") {
      if (riderId) {
        await supabase
          .from("riders")
          .update({ status: "on_trip" })
          .eq("id", riderId);
      }

      const { success } = await notifyHospital(rideId);
      if (success) {
        setRide((prev) => ({ ...prev, hospital_notified: true }));
      } else {
        alert(
          "Patient picked up, but hospital could not be notified. MedEvac team will follow up.",
        );
      }
    }

    if (status === "dropped_off" && riderId) {
      const { data: riderData } = await supabase
        .from("riders")
        .select("monthly_trips_count")
        .eq("id", riderId)
        .maybeSingle();

      await supabase
        .from("riders")
        .update({
          status: "available",
          monthly_trips_count: (riderData?.monthly_trips_count || 0) + 1,
        })
        .eq("id", riderId);

      navigate("/rider");
    }

    setLoading(false);
  };

  if (!ride) {
    return <div className="p-4">Loading active ride...</div>;
  }

  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const mapCenter = ride.patient_lat
    ? { lat: ride.patient_lat, lng: ride.patient_lng }
    : { lat: 6.5244, lng: 3.3792 };

  return (
    <div className="min-h-screen bg-gray-100 p-4 pb-24">
      <div className="bg-white rounded-lg p-4 max-w-md mx-auto">
        <h1 className="text-xl font-bold text-[#1A1A2E]">Active Ride</h1>
        <p className="mt-2">
          Status: <span className="font-bold">{ride.status}</span>
        </p>

        {hospital && (
          <div className="mt-3 p-3 bg-blue-50 rounded border border-blue-100">
            <p className="font-bold">{hospital.name}</p>
            <p className="text-sm text-gray-700">{hospital.address}</p>
          </div>
        )}

        {ride.hospital_notified && (
          <p className="mt-2 text-[#1E8449] font-semibold">
            Hospital Notified ✓
          </p>
        )}

        {mapsKey && ride.patient_lat && (
          <LoadScript googleMapsApiKey={mapsKey}>
            <GoogleMap
              mapContainerStyle={{ width: "100%", height: "220px", marginTop: 12 }}
              center={mapCenter}
              zoom={14}
            >
              <Marker
                position={{ lat: ride.patient_lat, lng: ride.patient_lng }}
                label="P"
              />
              {hospital && (
                <Marker
                  position={{ lat: hospital.lat, lng: hospital.lng }}
                  label="H"
                />
              )}
              {directions && <DirectionsRenderer directions={directions} />}
            </GoogleMap>
          </LoadScript>
        )}

        {ride.created_by_operator && patient?.phone_number ? (
          <div className="mt-4 p-3 bg-amber-50 border border-amber-200 rounded">
            <p className="font-semibold">Call center ride — call patient:</p>
            <p className="text-lg font-bold mt-1">{patient.phone_number}</p>
          </div>
        ) : (
          <div className="mt-4 border rounded p-3">
            <h3 className="font-bold mb-2">Chat with patient</h3>
            <div className="h-32 overflow-y-auto border p-2 mb-2">
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={`mb-1 ${msg.sender_role === "rider" ? "text-right" : "text-left"}`}
                >
                  <span className="inline-block p-1 rounded bg-gray-200">
                    {msg.content}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={newMessage}
                onChange={(e) => setNewMessage(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") sendMessage();
                }}
                className="flex-1 border p-2 rounded"
                placeholder="Type a message..."
                disabled={ride.status === "cancelled"}
              />
              <button
                onClick={sendMessage}
                disabled={ride.status === "cancelled"}
                className="bg-blue-600 text-white px-4 rounded disabled:opacity-50"
              >
                Send
              </button>
            </div>
          </div>
        )}

        <div className="mt-6 space-y-3">
          {ride.status === "accepted" && (
            <button
              onClick={() => updateStatus("picked_up")}
              disabled={loading}
              className="w-full bg-blue-600 text-white py-4 rounded font-bold min-h-[64px] text-lg"
            >
              {loading ? "Updating..." : "PATIENT PICKED UP"}
            </button>
          )}
          {ride.status === "picked_up" && (
            <button
              onClick={() => updateStatus("dropped_off")}
              disabled={loading}
              className="w-full bg-[#1E8449] text-white py-4 rounded font-bold min-h-[64px] text-lg"
            >
              {loading ? "Updating..." : "PATIENT DROPPED OFF"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
