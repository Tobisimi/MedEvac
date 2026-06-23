import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import {
  GoogleMap,
  LoadScript,
  Marker,
  DirectionsRenderer,
} from "@react-google-maps/api";

export default function PatientRideTracking() {
  const { rideId } = useParams();
  const navigate = useNavigate();
  const [ride, setRide] = useState(null);
  const [rider, setRider] = useState(null);
  const [hospital, setHospital] = useState(null);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [riderLocation, setRiderLocation] = useState(null);
  const [directions, setDirections] = useState(null);
  const mapRef = useRef();

  // Fetch ride, rider, hospital details
  useEffect(() => {
    const fetchRide = async () => {
      const { data: rideData } = await supabase
        .from("rides")
        .select("*, rider:riders(*), hospital:hospitals(*)")
        .eq("id", rideId)
        .single();
      if (rideData) {
        setRide(rideData);
        if (rideData.rider) setRider(rideData.rider);
        if (rideData.hospital) setHospital(rideData.hospital);
      }
    };
    fetchRide();

    // Subscribe to ride status changes
    const rideSub = supabase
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
          const updatedRide = payload.new;
          setRide(updatedRide);
          if (updatedRide.status === "dropped_off") {
            alert("You have arrived. Stay safe.");
            navigate("/patient/ride-history");
          }
        },
      )
      .subscribe();

    // Subscribe to messages
    const msgSub = supabase
      .channel(`messages-${rideId}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "messages",
          filter: `ride_id=eq.${rideId}`,
        },
        (payload) => {
          setMessages((prev) => [...prev, payload.new]);
        },
      )
      .subscribe();

    // Poll rider location every 3 seconds
    const interval = setInterval(async () => {
      if (rider?.id) {
        const { data } = await supabase
          .from("riders")
          .select("current_lat, current_lng")
          .eq("id", rider.id)
          .single();
        if (data?.current_lat && data?.current_lng) {
          setRiderLocation({ lat: data.current_lat, lng: data.current_lng });
        }
      }
    }, 3000);

    return () => {
      supabase.removeChannel(rideSub);
      supabase.removeChannel(msgSub);
      clearInterval(interval);
    };
  }, [rideId, rider?.id, navigate]);

  // Fetch messages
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
  }, [rideId]);

  // Calculate directions when rider location and patient location exist
  useEffect(() => {
    if (!riderLocation || !ride?.patient_lat || !ride?.patient_lng) return;
    const directionsService = new google.maps.DirectionsService();
    directionsService.route(
      {
        origin: { lat: riderLocation.lat, lng: riderLocation.lng },
        destination: { lat: ride.patient_lat, lng: ride.patient_lng },
        travelMode: google.maps.TravelMode.DRIVING,
      },
      (result, status) => {
        if (status === "OK") setDirections(result);
      },
    );
  }, [riderLocation, ride]);

  const sendMessage = async () => {
    if (!newMessage.trim()) return;
    const { error } = await supabase.from("messages").insert({
      ride_id: rideId,
      sender_role: "patient",
      content: newMessage,
    });
    if (!error) setNewMessage("");
  };

  const reportWrongRider = async () => {
    await supabase.from("wrong_rider_reports").insert({
      ride_id: rideId,
      patient_id: ride?.patient_id,
    });
    await supabase
      .from("rides")
      .update({ status: "cancelled" })
      .eq("id", rideId);
    alert("Alert sent to MedEvac team. Do not enter the vehicle.");
    navigate("/patient/home");
  };

  const mapContainerStyle = { width: "100%", height: "400px" };
  const center = { lat: ride?.patient_lat || 0, lng: ride?.patient_lng || 0 };

  if (!ride) return <div className="p-4">Loading ride details...</div>;

  return (
    <div className="min-h-screen bg-gray-100 pb-20">
      {/* Rider info header */}
      <div className="bg-white p-4 shadow flex items-center gap-4">
        <img
          src={rider?.profile_photo_url || "/default-avatar.png"}
          className="w-16 h-16 rounded-full"
          alt="Rider"
        />
        <div>
          <h2 className="font-bold text-lg">{rider?.full_name || "Rider"}</h2>
          <p className="text-gray-600">
            Plate: {rider?.vehicle_plate_number || "N/A"}
          </p>
        </div>
      </div>

      {/* Map */}
      <LoadScript googleMapsApiKey={import.meta.env.VITE_GOOGLE_MAPS_API_KEY}>
        <GoogleMap
          mapContainerStyle={mapContainerStyle}
          center={center}
          zoom={14}
        >
          {ride?.patient_lat && (
            <Marker
              position={{ lat: ride.patient_lat, lng: ride.patient_lng }}
              label="You"
            />
          )}
          {riderLocation && (
            <Marker
              position={riderLocation}
              label="Rider"
              icon="http://maps.google.com/mapfiles/ms/icons/green-dot.png"
            />
          )}
          {hospital && (
            <Marker
              position={{ lat: hospital.lat, lng: hospital.lng }}
              label="Hospital"
            />
          )}
          {directions && <DirectionsRenderer directions={directions} />}
        </GoogleMap>
      </LoadScript>

      {/* Status & ETA */}
      <div className="bg-white p-4 m-4 rounded shadow">
        <p className="font-bold">Status: {ride.status}</p>
        <p>ETA: {riderLocation ? "Calculating..." : "Waiting for rider"}</p>
      </div>

      {/* Chat */}
      <div className="bg-white p-4 m-4 rounded shadow">
        <h3 className="font-bold mb-2">Chat with rider</h3>
        <div className="h-40 overflow-y-auto border p-2 mb-2">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`mb-1 ${msg.sender_role === "patient" ? "text-right" : "text-left"}`}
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
            className="flex-1 border p-2 rounded"
            placeholder="Type a message..."
          />
          <button
            onClick={sendMessage}
            className="bg-blue-600 text-white px-4 rounded"
          >
            Send
          </button>
        </div>
      </div>

      {/* Wrong rider button */}
      <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t">
        <button
          onClick={reportWrongRider}
          className="w-full bg-red-600 text-white py-3 rounded font-bold"
        >
          ⚠️ This is NOT my rider
        </button>
      </div>
    </div>
  );
}
