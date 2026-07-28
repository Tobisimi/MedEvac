import { useState, useEffect, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  Bot,
  Car,
  CheckCircle2,
  Clock,
  MapPin,
  Send,
  ShieldAlert,
  User,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import {
  GoogleMap,
  LoadScript,
  Marker,
  DirectionsRenderer,
} from "@react-google-maps/api";
import PageHeader from "../../components/layout/PageHeader";
import Card, { CardTitle } from "../../components/ui/Card";
import StatusPill from "../../components/ui/StatusPill";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Skeleton from "../../components/ui/Skeleton";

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
  const { toast } = useToast();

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
            toast("You have arrived. Stay safe.", "success");
            navigate("/patient/history");
          }
        },
      )
      .subscribe();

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
  }, [rideId, navigate, toast]);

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

    const riderLocChannel = supabase
      .channel(`rider-location-${rider.id}`)
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "riders",
          filter: `id=eq.${rider.id}`,
        },
        (payload) => {
          const { current_lat, current_lng } = payload.new;
          if (current_lat != null && current_lng != null) {
            setRiderLocation({ lat: current_lat, lng: current_lng });
          }
        },
      )
      .subscribe();

    const interval = setInterval(fetchRiderLocation, 5000);

    return () => {
      clearInterval(interval);
      supabase.removeChannel(riderLocChannel);
    };
  }, [rider?.id]);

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
      toast("Unable to send alert. Please try again.", "error");
      return;
    }

    const { error: reportError } = await supabase
      .from("wrong_rider_reports")
      .insert({
        ride_id: rideId,
        patient_id: patientId,
      });

    if (reportError) {
      toast("Unable to send alert. Please try again.", "error");
      return;
    }

    const { error: cancelError } = await supabase
      .from("rides")
      .update({ status: "cancelled" })
      .eq("id", rideId);

    if (cancelError) {
      toast("Alert sent, but we could not update ride status.", "warning");
      return;
    }

    toast("Alert sent to MedEvac team. Do NOT enter the vehicle.", "warning");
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

  if (rideError) {
    return (
      <div className="min-h-screen bg-surface">
        <PageHeader title="Ride Tracking" backTo="/patient" />
        <p className="p-4 text-emergency" role="alert">
          {rideError}
        </p>
      </div>
    );
  }

  if (!ride) {
    return (
      <div className="min-h-screen bg-surface">
        <PageHeader title="Ride Tracking" backTo="/patient" />
        <div className="p-4 space-y-3">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-[400px] w-full" />
          <Skeleton className="h-32 w-full" />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`min-h-screen bg-surface ${showWrongRiderButton ? "pb-28" : "pb-4"}`}
    >
      <PageHeader title="Ride Tracking" backTo="/patient" />

      <Card className="mx-4 mt-4 flex items-center gap-4" padding>
        {rider ? (
          <>
            {rider.profile_photo_url ? (
              <img
                src={rider.profile_photo_url}
                className="w-16 h-16 rounded-full object-cover border-2 border-emergency"
                alt={rider.full_name}
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-emergency text-white flex items-center justify-center font-bold text-xl border-2 border-emergency">
                {rider.full_name?.charAt(0) || "R"}
              </div>
            )}
            <div className="flex-1 min-w-0">
              <h2 className="font-bold text-lg text-navy">{rider.full_name}</h2>
              <p className="text-muted inline-flex items-center gap-1.5 text-sm">
                <Car className="w-4 h-4 shrink-0" aria-hidden />
                Plate: {rider.vehicle_plate_number}
              </p>
            </div>
          </>
        ) : (
          <div className="flex items-center gap-3">
            <div className="w-16 h-16 rounded-full bg-warning-light flex items-center justify-center">
              <User className="w-8 h-8 text-warning" aria-hidden />
            </div>
            <div>
              <h2 className="font-bold text-lg text-warning">
                Finding your rider...
              </h2>
              <p className="text-muted text-sm">
                A rider will be assigned shortly.
              </p>
            </div>
          </div>
        )}
      </Card>

      <div className="mx-4 mt-4 rounded-card overflow-hidden border border-border">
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
      </div>

      <Card className="mx-4 mt-4" padding>
        <div
          className="flex flex-wrap items-center gap-2 mb-3"
          aria-live="polite"
          aria-atomic="true"
        >
          <span className="text-sm font-medium text-navy">Status:</span>
          <StatusPill status={ride.status} />
        </div>

        <Link
          to="/patient/ai-assistant"
          className="inline-flex items-center gap-2 text-sm text-info font-medium min-h-touch"
        >
          <Bot className="w-4 h-4" aria-hidden />
          AI First-Aid Assistant — get help while you wait
        </Link>

        {ride.hospital_notified && (
          <p className="text-success font-semibold mt-3 inline-flex items-center gap-1.5 text-sm">
            <CheckCircle2 className="w-4 h-4" aria-hidden />
            Hospital Notified
          </p>
        )}

        {ride.status === "picked_up" && rider && hospital && (
          <p className="mt-3 text-navy text-sm">
            {rider.full_name} has picked you up. Heading to {hospital.name}.
          </p>
        )}

        <p className="mt-3 text-navy inline-flex items-center gap-1.5 text-sm">
          <Clock className="w-4 h-4 text-muted shrink-0" aria-hidden />
          <span>
            ETA: <span className="font-semibold">{etaText}</span>
          </span>
        </p>

        {hospital && (
          <p className="mt-2 text-muted inline-flex items-center gap-1.5 text-sm">
            <MapPin className="w-4 h-4 shrink-0" aria-hidden />
            {hospital.name}
          </p>
        )}
      </Card>

      <Card className="mx-4 mt-4" padding>
        <CardTitle className="mb-3">Chat with rider</CardTitle>
        <div
          className="h-40 overflow-y-auto border border-border rounded-lg p-3 mb-3 bg-surface-muted/30"
          role="log"
          aria-label="Chat messages"
        >
          {messages.length === 0 ? (
            <p className="text-sm text-muted text-center py-6">
              No messages yet. Say hello to your rider.
            </p>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`mb-2 flex ${msg.sender_role === "patient" ? "justify-end" : "justify-start"}`}
              >
                <span
                  className={`inline-block px-3 py-2 rounded-lg text-sm max-w-[80%] ${
                    msg.sender_role === "patient"
                      ? "bg-info-light text-info"
                      : "bg-surface-muted text-navy"
                  }`}
                >
                  {msg.content}
                </span>
              </div>
            ))
          )}
        </div>
        <div className="flex gap-2 items-end">
          <Input
            type="text"
            value={newMessage}
            onChange={(e) => setNewMessage(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") sendMessage();
            }}
            placeholder="Type a message..."
            disabled={ride.status === "cancelled"}
            className="flex-1"
            inputClassName="min-h-touch"
          />
          <Button
            onClick={sendMessage}
            disabled={ride.status === "cancelled" || !newMessage.trim()}
            variant="primary"
            size="md"
            aria-label="Send message"
          >
            <Send className="w-4 h-4" aria-hidden />
          </Button>
        </div>
      </Card>

      {showWrongRiderButton && (
        <div className="fixed bottom-0 left-0 right-0 p-4 bg-surface-card border-t border-border safe-area-pb z-40">
          <Button
            onClick={reportWrongRider}
            variant="destructive"
            size="block"
          >
            <ShieldAlert className="w-5 h-5" aria-hidden />
            This is NOT my rider
          </Button>
        </div>
      )}
    </div>
  );
}
