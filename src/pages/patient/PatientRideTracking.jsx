import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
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
  const [rideError, setRideError] = useState("");
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [riderLocation, setRiderLocation] = useState(null);
  const [directions, setDirections] = useState(null);
  const mapRef = useRef();

  // Fetch ride first, then conditionally fetch rider/hospital.
  // This avoids blocking render when rider_id or hospital_id are still null.
  useEffect(() => {
    if (!rideId) {
      setRideError("Missing ride ID.");
      return;
    }

    const fetchRideDetails = async () => {
      const { data: rideData, error: rideFetchError } = await supabase
        .from("rides")
        .select("*")
        .eq("id", rideId)
        .maybeSingle();

      if (rideFetchError || !rideData) {
        setRideError("Unable to load ride details right now.");
        return;
      }

      setRideError("");
      setRide(rideData);

      if (rideData.rider_id) {
        const { data: riderData } = await supabase
          .from("riders")
          .select("*")
          .eq("id", rideData.rider_id)
          .maybeSingle();
        setRider(riderData || null);
      } else {
        setRider(null);
      }

      if (rideData.hospital_id) {
        const { data: hospitalData } = await supabase
          .from("hospitals")
          .select("*")
          .eq("id", rideData.hospital_id)
          .maybeSingle();
        setHospital(hospitalData || null);
      } else {
        setHospital(null);
      }
    };
    fetchRideDetails();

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

          if (updatedRide.rider_id) {
            supabase
              .from("riders")
              .select("*")
              .eq("id", updatedRide.rider_id)
              .maybeSingle()
              .then(({ data }) => setRider(data || null));
          } else {
            setRider(null);
          }

          if (updatedRide.hospital_id) {
            supabase
              .from("hospitals")
              .select("*")
              .eq("id", updatedRide.hospital_id)
              .maybeSingle()
              .then(({ data }) => setHospital(data || null));
          } else {
            setHospital(null);
          }

          if (updatedRide.status === "dropped_off") {
            alert("You have arrived. Stay safe.");
            navigate("/patient/history");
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
          setMessages((prev) => {
            if (prev.some((msg) => msg.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(rideSub);
      supabase.removeChannel(msgSub);
    };
  }, [rideId, navigate]);

  // Poll rider GPS while assigned (riders table — separate from rides/messages realtime)
  useEffect(() => {
    if (!rider?.id) return;

    const fetchRiderLocation = async () => {
      const { data } = await supabase
        .from("riders")
        .select("current_lat, current_lng")
        .eq("id", rider.id)
        .maybeSingle();
      if (data?.current_lat && data?.current_lng) {
        setRiderLocation({ lat: data.current_lat, lng: data.current_lng });
      }
    };

    fetchRiderLocation();
    const interval = setInterval(fetchRiderLocation, 5000);

    return () => clearInterval(interval);
  }, [rider?.id]);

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

  // Calculate directions — rider→patient before pickup, current→hospital after pickup
  useEffect(() => {
    if (!ride || !window.google?.maps) return;

    let origin = null;
    let destination = null;

    if (ride.status === "picked_up" && hospital?.lat) {
      origin = riderLocation || {
        lat: ride.patient_lat,
        lng: ride.patient_lng,
      };
      destination = { lat: hospital.lat, lng: hospital.lng };
    } else if (riderLocation && ride.patient_lat) {
      origin = riderLocation;
      destination = { lat: ride.patient_lat, lng: ride.patient_lng };
    }

    if (!origin || !destination) return;

    const updateDirections = () => {
      const directionsService = new google.maps.DirectionsService();
      directionsService.route(
        {
          origin,
          destination,
          travelMode: google.maps.TravelMode.DRIVING,
        },
        (result, status) => {
          if (status === "OK") setDirections(result);
        },
      );
    };

    updateDirections();
    const etaInterval = setInterval(updateDirections, 30000);
    return () => clearInterval(etaInterval);
  }, [riderLocation, ride, hospital]);

  const sendMessage = async () => {
    if (!newMessage.trim() || ride?.status === "cancelled") return;

    const content = newMessage.trim();
    const { error } = await supabase.from("messages").insert({
      ride_id: rideId,
      sender_role: "patient",
      content,
    });
    if (!error) setNewMessage("");
  };

  const reportWrongRider = async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const patientId = ride?.patient_id || user?.id;

    if (!patientId) {
      alert("Unable to send alert. Please try again.");
      return;
    }

    const { error: reportError } = await supabase
      .from("wrong_rider_reports")
      .insert({
        ride_id: rideId,
        patient_id: patientId,
      });

    if (reportError) {
      alert("Unable to send alert. Please try again.");
      return;
    }

    const { error: cancelError } = await supabase
      .from("rides")
      .update({ status: "cancelled" })
      .eq("id", rideId);

    if (cancelError) {
      alert("Alert sent, but we could not update ride status.");
      return;
    }

    alert("Alert sent to MedEvac team. Do NOT enter the vehicle.");
    navigate("/patient");
  };

  const showWrongRiderButton =
    rider && ["accepted", "picked_up"].includes(ride?.status);

  const etaText = directions?.routes?.[0]?.legs?.[0]?.duration?.text
    ? directions.routes[0].legs[0].duration.text
    : riderLocation
      ? "Calculating..."
      : "Waiting for rider";

  const mapContainerStyle = { width: "100%", height: "400px" };
  const center = { lat: ride?.patient_lat || 0, lng: ride?.patient_lng || 0 };

  if (rideError) return <div className="p-4 text-red-600">{rideError}</div>;
  if (!ride) return <div className="p-4">Loading ride details...</div>;

  return (
    <div className="min-h-screen bg-gray-100 pb-20">
      {/* Rider info header */}
      <div className="bg-white p-4 shadow flex items-center gap-4">
        {rider ? (
          <>
            {rider.profile_photo_url ? (
              <img
                src={rider.profile_photo_url}
                className="w-16 h-16 rounded-full object-cover border-2 border-red-600"
                alt={rider.full_name}
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-red-600 text-white flex items-center justify-center font-bold text-xl border-2 border-red-600">
                {rider.full_name?.charAt(0) || "R"}
              </div>
            )}
            <div>
              <h2 className="font-bold text-lg">{rider.full_name}</h2>
              <p className="text-gray-600">
                Plate: {rider.vehicle_plate_number}
              </p>
            </div>
          </>
        ) : (
          <div>
            <h2 className="font-bold text-lg text-amber-600">
              Finding your rider...
            </h2>
            <p className="text-gray-600">A rider will be assigned shortly.</p>
          </div>
        )}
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
        <Link
          to="/patient/ai-assistant"
          className="inline-block mt-2 text-sm text-red-600 font-medium"
        >
          AI First-Aid Assistant — get help while you wait
        </Link>
        {ride.hospital_notified && (
          <p className="text-green-700 font-semibold mt-1">
            Hospital Notified ✓
          </p>
        )}
        {ride.status === "picked_up" && rider && hospital && (
          <p className="mt-2">
            {rider.full_name} has picked you up. Heading to {hospital.name}.
          </p>
        )}
        <p className="mt-1">
          ETA: {etaText}
        </p>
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

      {/* Wrong rider button */}
      {showWrongRiderButton && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-white border-t">
          <button
            onClick={reportWrongRider}
            className="w-full bg-red-600 text-white py-3 rounded font-bold"
          >
            ⚠️ This is NOT my rider
          </button>
        </div>
      )}
    </div>
  );
}
