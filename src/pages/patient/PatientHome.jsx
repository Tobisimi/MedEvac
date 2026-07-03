import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Bot, Building2 } from "lucide-react";
import { supabase } from "../../lib/supabase";
import EmergencyButton from "../../components/EmergencyButton";
import InstallPrompt from "../../components/InstallPrompt";
import { findNearestHospitals } from "../../lib/geo";
import PageHeader from "../../components/layout/PageHeader";
import PatientBottomNav from "../../components/layout/PatientBottomNav";
import HospitalCard from "../../components/cards/HospitalCard";
import { SkeletonCard } from "../../components/ui/Skeleton";
import Card from "../../components/ui/Card";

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
    return (
      <div className="min-h-screen bg-surface pb-24">
        <PageHeader title="MedEvac" subtitle="Loading your home screen…" />
        <div className="p-4 space-y-3">
          <SkeletonCard />
          <SkeletonCard />
          <SkeletonCard />
        </div>
        <PatientBottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-24">
      <InstallPrompt />

      <PageHeader
        title={`Welcome, ${patientName}`}
        subtitle="MedEvac is ready to help"
      >
        <Link
          to="/patient/ai-assistant"
          className="inline-flex items-center gap-2 mt-3 text-sm font-medium bg-white/15 hover:bg-white/25 px-3 py-2 rounded-lg min-h-touch transition-colors"
        >
          <Bot className="w-4 h-4" aria-hidden />
          AI First-Aid Assistant — get help while you wait
        </Link>
      </PageHeader>

      <div className="p-4">
        <EmergencyButton />

        <div className="mt-8">
          <h2 className="font-semibold text-navy mb-3">Nearest Hospitals</h2>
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
            <Card className="text-center py-8">
              <Building2
                className="w-10 h-10 text-muted mx-auto mb-3"
                aria-hidden
              />
              <p className="text-muted text-sm">
                No hospitals found nearby right now. Emergency help is still
                available using the button above.
              </p>
            </Card>
          )}
        </div>
      </div>

      <PatientBottomNav />
    </div>
  );
}
