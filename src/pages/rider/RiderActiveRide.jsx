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
import PageHeader from "../../components/layout/PageHeader";
import Button from "../../components/ui/Button";
import Card, { CardTitle } from "../../components/ui/Card";
import Input from "../../components/ui/Input";
import StatusPill from "../../components/ui/StatusPill";
import { SkeletonCard } from "../../components/ui/Skeleton";
import { useToast } from "../../context/ToastContext";
import { cn } from "../../lib/cn";
import { Phone, CheckCircle2 } from "lucide-react";

const RIDE_STEPS = [
  { key: "accepted", label: "Accepted" },
  { key: "picked_up", label: "Picked up" },
  { key: "dropped_off", label: "Dropped off" },
];

function RideStepper({ status }) {
  const stepOrder = RIDE_STEPS.map((s) => s.key);
  const currentIndex = stepOrder.indexOf(status);

  return (
    <ol className="flex items-center w-full gap-1" aria-label="Ride progress">
      {RIDE_STEPS.map((step, index) => {
        const isComplete = currentIndex > index;
        const isCurrent = currentIndex === index;
        const isUpcoming = currentIndex < index;

        return (
          <li key={step.key} className="flex-1 flex flex-col items-center gap-1">
            <div className="flex items-center w-full">
              {index > 0 && (
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    isComplete || isCurrent ? "bg-success" : "bg-border",
                  )}
                  aria-hidden
                />
              )}
              <div
                className={cn(
                  "w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 border-2",
                  isComplete && "bg-success border-success text-white",
                  isCurrent && "bg-info border-info text-white",
                  isUpcoming && "bg-surface-muted border-border text-muted",
                )}
                aria-current={isCurrent ? "step" : undefined}
              >
                {index + 1}
              </div>
              {index < RIDE_STEPS.length - 1 && (
                <div
                  className={cn(
                    "h-0.5 flex-1",
                    isComplete ? "bg-success" : "bg-border",
                  )}
                  aria-hidden
                />
              )}
            </div>
            <span
              className={cn(
                "text-[10px] sm:text-xs font-medium text-center leading-tight",
                isCurrent ? "text-info" : isComplete ? "text-success" : "text-muted",
              )}
            >
              {step.label}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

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
  const { toast } = useToast();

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
            toast("Ride was cancelled.", "warning");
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
  }, [rideId, navigate, toast]);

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
      toast(error.message, "error");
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
        toast(
          "Patient picked up, but hospital could not be notified. MedEvac team will follow up.",
          "warning",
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
    return (
      <div className="page-shell">
        <PageHeader
          variant="navy"
          title="Active ride"
          backTo="/rider"
          backLabel="Dashboard"
        />
        <div className="page-main">
          <SkeletonCard />
        </div>
      </div>
    );
  }

  const mapsKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
  const mapCenter = ride.patient_lat
    ? { lat: ride.patient_lat, lng: ride.patient_lng }
    : { lat: 6.5244, lng: 3.3792 };

  return (
    <div className="page-shell">
      <PageHeader
        variant="navy"
        title="Active ride"
        backTo="/rider"
        backLabel="Dashboard"
      >
        <div className="mt-3">
          <StatusPill status={ride.status} />
        </div>
      </PageHeader>

      <div className="page-main space-y-4">
        <Card>
          <CardTitle className="mb-4">Progress</CardTitle>
          <RideStepper status={ride.status} />
        </Card>

        {hospital && (
          <Card>
            <CardTitle className="mb-1">Destination hospital</CardTitle>
            <p className="font-semibold text-navy">{hospital.name}</p>
            <p className="text-sm text-muted mt-1">{hospital.address}</p>
          </Card>
        )}

        {ride.hospital_notified && (
          <div className="flex items-center gap-2 text-success font-semibold text-sm">
            <CheckCircle2 className="w-5 h-5" aria-hidden />
            Hospital notified
          </div>
        )}

        {mapsKey && ride.patient_lat && (
          <Card padding={false} className="overflow-hidden">
            <LoadScript googleMapsApiKey={mapsKey}>
              <GoogleMap
                mapContainerStyle={{ width: "100%", height: "220px" }}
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
          </Card>
        )}

        {ride.created_by_operator && patient?.phone_number ? (
          <Card className="bg-warning-light/50 border-warning/30">
            <CardTitle className="mb-2">Call center ride</CardTitle>
            <p className="text-sm text-muted mb-2">Call patient directly:</p>
            <a
              href={`tel:${patient.phone_number}`}
              className="inline-flex items-center gap-2 text-lg font-bold text-navy hover:text-info"
            >
              <Phone className="w-5 h-5" aria-hidden />
              {patient.phone_number}
            </a>
          </Card>
        ) : (
          <Card>
            <CardTitle className="mb-3">Chat with patient</CardTitle>
            <div className="h-32 overflow-y-auto border border-border rounded-lg p-2 mb-3 bg-surface">
              {messages.length === 0 && (
                <p className="text-sm text-muted text-center py-4">No messages yet</p>
              )}
              {messages.map((msg) => (
                <div
                  key={msg.id}
                  className={cn(
                    "mb-2",
                    msg.sender_role === "rider" ? "text-right" : "text-left",
                  )}
                >
                  <span
                    className={cn(
                      "inline-block px-3 py-1.5 rounded-lg text-sm max-w-[85%]",
                      msg.sender_role === "rider"
                        ? "bg-info text-white"
                        : "bg-surface-muted text-navy",
                    )}
                  >
                    {msg.content}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex gap-2">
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
                variant="primary"
                size="md"
                onClick={sendMessage}
                disabled={ride.status === "cancelled"}
              >
                Send
              </Button>
            </div>
          </Card>
        )}

        <div className="space-y-3">
          {ride.status === "accepted" && (
            <Button
              variant="primary"
              size="lg"
              className="w-full min-h-emergency"
              onClick={() => updateStatus("picked_up")}
              loading={loading}
              disabled={loading}
            >
              Patient picked up
            </Button>
          )}
          {ride.status === "picked_up" && (
            <Button
              variant="success"
              size="lg"
              className="w-full min-h-emergency"
              onClick={() => updateStatus("dropped_off")}
              loading={loading}
              disabled={loading}
            >
              Patient dropped off
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
