import { useState, useEffect } from "react";
import {
  ChevronDown,
  ChevronUp,
  ClipboardList,
  MessageSquare,
} from "lucide-react";
import { supabase } from "../../lib/supabase";
import PageHeader from "../../components/layout/PageHeader";
import PatientBottomNav from "../../components/layout/PatientBottomNav";
import Card, { CardTitle } from "../../components/ui/Card";
import StatusPill from "../../components/ui/StatusPill";
import { SkeletonCard } from "../../components/ui/Skeleton";

function getDurationMinutes(start, end) {
  if (!start || !end) return null;
  const minutes = Math.round(
    (new Date(end).getTime() - new Date(start).getTime()) / 60000,
  );
  return minutes > 0 ? minutes : null;
}

export default function PatientRideHistory() {
  const [rides, setRides] = useState([]);
  const [expandedRideId, setExpandedRideId] = useState(null);
  const [chatLogs, setChatLogs] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        setLoading(false);
        return;
      }

      const { data: rideData } = await supabase
        .from("rides")
        .select("*")
        .eq("patient_id", user.id)
        .eq("status", "dropped_off")
        .order("dropped_off_at", { ascending: false });

      if (!rideData?.length) {
        setRides([]);
        setLoading(false);
        return;
      }

      const riderIds = [...new Set(rideData.map((r) => r.rider_id).filter(Boolean))];
      const hospitalIds = [
        ...new Set(rideData.map((r) => r.hospital_id).filter(Boolean)),
      ];

      const [{ data: riders }, { data: hospitals }] = await Promise.all([
        riderIds.length
          ? supabase.from("riders").select("id, full_name").in("id", riderIds)
          : Promise.resolve({ data: [] }),
        hospitalIds.length
          ? supabase.from("hospitals").select("id, name").in("id", hospitalIds)
          : Promise.resolve({ data: [] }),
      ]);

      const riderMap = Object.fromEntries((riders || []).map((r) => [r.id, r]));
      const hospitalMap = Object.fromEntries(
        (hospitals || []).map((h) => [h.id, h]),
      );

      setRides(
        rideData.map((ride) => ({
          ...ride,
          riderName: riderMap[ride.rider_id]?.full_name || "Rider",
          hospitalName: hospitalMap[ride.hospital_id]?.name || "Hospital",
          durationMinutes: getDurationMinutes(
            ride.accepted_at,
            ride.dropped_off_at,
          ),
        })),
      );
      setLoading(false);
    };

    fetchHistory();
  }, []);

  const toggleChat = async (rideId) => {
    if (expandedRideId === rideId) {
      setExpandedRideId(null);
      return;
    }

    setExpandedRideId(rideId);

    if (chatLogs[rideId]) return;

    const { data } = await supabase
      .from("messages")
      .select("*")
      .eq("ride_id", rideId)
      .order("sent_at", { ascending: true });

    setChatLogs((prev) => ({ ...prev, [rideId]: data || [] }));
  };

  return (
    <div className="min-h-screen bg-surface pb-24">
      <PageHeader title="Ride History" backTo="/patient" />

      <div className="p-4 space-y-3 max-w-lg mx-auto">
        {loading && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {!loading && rides.length === 0 && (
          <Card className="text-center py-10">
            <ClipboardList
              className="w-10 h-10 text-muted mx-auto mb-3"
              aria-hidden
            />
            <CardTitle className="mb-1">No completed rides yet</CardTitle>
            <p className="text-sm text-muted">
              Your past emergency rides will appear here once completed.
            </p>
          </Card>
        )}

        {rides.map((ride) => {
          const isExpanded = expandedRideId === ride.id;
          return (
            <Card key={ride.id} padding={false} className="overflow-hidden">
              <button
                type="button"
                onClick={() => toggleChat(ride.id)}
                className="w-full text-left p-4 min-h-touch hover:bg-surface-muted/50 transition-colors"
                aria-expanded={isExpanded}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-navy">
                      {ride.dropped_off_at
                        ? new Date(ride.dropped_off_at).toLocaleString()
                        : "Completed ride"}
                    </p>
                    <p className="text-sm text-muted mt-1">
                      Rider: {ride.riderName}
                    </p>
                    <p className="text-sm text-muted">
                      Hospital: {ride.hospitalName}
                    </p>
                    <p className="text-sm text-muted">
                      Duration:{" "}
                      {ride.durationMinutes
                        ? `${ride.durationMinutes} minutes`
                        : "Not recorded"}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2 shrink-0">
                    <StatusPill status="dropped_off" />
                    {isExpanded ? (
                      <ChevronUp className="w-5 h-5 text-muted" aria-hidden />
                    ) : (
                      <ChevronDown className="w-5 h-5 text-muted" aria-hidden />
                    )}
                  </div>
                </div>
                <p className="text-xs text-info mt-2 inline-flex items-center gap-1">
                  <MessageSquare className="w-3.5 h-3.5" aria-hidden />
                  {isExpanded ? "Hide chat log" : "View chat log"}
                </p>
              </button>

              {isExpanded && (
                <div className="px-4 pb-4 border-t border-border pt-3">
                  <h3 className="font-medium text-sm text-navy mb-2">
                    Chat log
                  </h3>
                  {(chatLogs[ride.id] || []).length === 0 ? (
                    <p className="text-sm text-muted">No messages</p>
                  ) : (
                    <ul className="space-y-2 text-sm max-h-40 overflow-y-auto">
                      {(chatLogs[ride.id] || []).map((msg) => (
                        <li
                          key={msg.id}
                          className="bg-surface-muted rounded-lg p-2"
                        >
                          <span className="font-medium capitalize text-navy">
                            {msg.sender_role}:
                          </span>{" "}
                          <span className="text-muted-foreground">
                            {msg.content}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </Card>
          );
        })}
      </div>

      <PatientBottomNav />
    </div>
  );
}
