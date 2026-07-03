import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { supabase } from "../../lib/supabase";
import EmergencyButton from "../../components/EmergencyButton";
import InstallPrompt from "../../components/InstallPrompt";
import { findNearestHospitals } from "../../lib/geo";

export default function PatientHome() {
  const [patientName, setPatientName] = useState("");
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [nearestHospitals, setNearestHospitals] = useState([]);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAuth = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        navigate("/patient/login");
        return;
      }

      const { data: patient } = await supabase
        .from("patients")
        .select("full_name")
        .eq("id", user.id)
        .maybeSingle();

      setPatientName(patient?.full_name || "Patient");

      const { data: hospitals } = await supabase.from("hospitals").select("*");

      const loadHospitals = (lat, lng) => {
        setNearestHospitals(findNearestHospitals(hospitals || [], lat, lng, 3));
      };

      if (navigator.geolocation && hospitals?.length) {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            loadHospitals(pos.coords.latitude, pos.coords.longitude),
          () => setNearestHospitals((hospitals || []).slice(0, 3)),
        );
      } else {
        setNearestHospitals((hospitals || []).slice(0, 3));
      }

      setCheckingAuth(false);
    };

    checkAuth();
  }, [navigate]);

  if (checkingAuth) {
    return <div className="p-4">Loading your home screen...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <InstallPrompt />

      <div className="bg-[#C0392B] text-white p-4">
        <h1 className="text-xl font-bold">Welcome, {patientName}</h1>
        <p className="text-sm opacity-90">MedEvac is ready to help</p>
        <Link
          to="/patient/ai-assistant"
          className="inline-block mt-2 text-sm bg-white/20 px-3 py-1 rounded"
        >
          AI First-Aid Assistant — get help while you wait
        </Link>
      </div>

      <div className="p-4">
        <EmergencyButton />

        <div className="mt-8">
          <h2 className="font-semibold text-gray-800 mb-3">
            Nearest Hospitals
          </h2>
          {nearestHospitals.length ? (
            <div className="space-y-3">
              {nearestHospitals.map((h) => (
                <HospitalCard
                  key={h.id}
                  name={h.name}
                  distance={
                    h.distanceKm != null
                      ? `${h.distanceKm.toFixed(1)} km`
                      : "Nearby"
                  }
                  eta={
                    h.etaMinutes != null ? `${h.etaMinutes} min` : "—"
                  }
                />
              ))}
            </div>
          ) : (
            <p className="text-sm text-gray-500">
              Hospital data loading. Run supabase_schema.sql to seed hospitals.
            </p>
          )}
        </div>
      </div>

      <div className="fixed bottom-0 w-full bg-white border-t flex justify-around p-3">
        <NavItem icon="🏠" label="Home" to="/patient" active />
        <NavItem icon="🤖" label="AI Assistant" to="/patient/ai-assistant" />
        <NavItem icon="📋" label="Ride History" to="/patient/history" />
        <NavItem icon="👤" label="Profile" to="/patient/profile" />
      </div>
    </div>
  );
}

function HospitalCard({ name, distance, eta }) {
  return (
    <div className="bg-white p-3 rounded-lg shadow-sm border border-gray-100">
      <div className="font-medium text-gray-800">{name}</div>
      <div className="text-sm text-gray-500 flex gap-4 mt-1">
        <span>📍 {distance}</span>
        <span>⏱️ {eta}</span>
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
