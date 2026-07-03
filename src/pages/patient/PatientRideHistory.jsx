import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../../lib/supabase";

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
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="bg-red-600 text-white p-4">
        <Link to="/patient" className="text-sm opacity-90">
          ← Back
        </Link>
        <h1 className="text-xl font-bold mt-2">Ride History</h1>
      </div>

      <div className="p-4 space-y-3">
        {loading && <p className="text-gray-500">Loading rides...</p>}

        {!loading && rides.length === 0 && (
          <p className="text-gray-500">No completed rides yet.</p>
        )}

        {rides.map((ride) => (
          <div key={ride.id} className="bg-white rounded-lg shadow p-4">
            <button
              onClick={() => toggleChat(ride.id)}
              className="w-full text-left"
            >
              <p className="font-semibold text-gray-800">
                {ride.dropped_off_at
                  ? new Date(ride.dropped_off_at).toLocaleString()
                  : "Completed ride"}
              </p>
              <p className="text-sm text-gray-600 mt-1">
                Rider: {ride.riderName}
              </p>
              <p className="text-sm text-gray-600">
                Hospital: {ride.hospitalName}
              </p>
              <p className="text-sm text-gray-600">
                Duration:{" "}
                {ride.durationMinutes
                  ? `${ride.durationMinutes} minutes`
                  : "Not recorded"}
              </p>
              <p className="text-xs text-red-600 mt-2">
                Tap to {expandedRideId === ride.id ? "hide" : "view"} chat log
              </p>
            </button>

            {expandedRideId === ride.id && (
              <div className="mt-3 border-t pt-3">
                <h3 className="font-medium text-sm mb-2">Chat log</h3>
                {(chatLogs[ride.id] || []).length === 0 ? (
                  <p className="text-sm text-gray-500">No messages</p>
                ) : (
                  <ul className="space-y-1 text-sm max-h-40 overflow-y-auto">
                    {(chatLogs[ride.id] || []).map((msg) => (
                      <li key={msg.id} className="bg-gray-50 rounded p-2">
                        <span className="font-medium capitalize">
                          {msg.sender_role}:
                        </span>{" "}
                        {msg.content}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      <div className="fixed bottom-0 w-full bg-white border-t flex justify-around p-3">
        <NavItem icon="🏠" label="Home" to="/patient" />
        <NavItem icon="🤖" label="AI Assistant" to="/patient/ai-assistant" />
        <NavItem icon="📋" label="Ride History" to="/patient/history" active />
        <NavItem icon="👤" label="Profile" to="/patient/profile" />
      </div>
    </div>
  );
}

function NavItem({ icon, label, to, active }) {
  return (
    <Link
      to={to}
      className={`flex flex-col items-center ${active ? "text-red-600" : "text-gray-500"}`}
    >
      <span className="text-xl">{icon}</span>
      <span className="text-xs mt-1">{label}</span>
    </Link>
  );
}
