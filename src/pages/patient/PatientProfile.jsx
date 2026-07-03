import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { LogOut } from "lucide-react";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import PageHeader from "../../components/layout/PageHeader";
import PatientBottomNav from "../../components/layout/PatientBottomNav";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
import Skeleton from "../../components/ui/Skeleton";
import { cn } from "../../lib/cn";

const MEDICAL_CONDITION_OPTIONS = [
  "Asthma",
  "Hypertension",
  "Diabetes",
  "Pregnancy",
  "Epilepsy",
  "Allergies",
];

const selectClassName =
  "w-full min-h-touch px-3 py-2 rounded-lg border border-border bg-surface-card text-navy focus:border-info focus:ring-1 focus:ring-info";

export default function PatientProfile() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [conditions, setConditions] = useState([]);
  const [otherCondition, setOtherCondition] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  useEffect(() => {
    const loadProfile = async () => {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        navigate("/patient/login");
        return;
      }

      const { data: patient } = await supabase
        .from("patients")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (patient) {
        setFullName(patient.full_name || "");
        setAge(patient.age?.toString() || "");
        setGender(patient.gender || "");
        setBloodGroup(patient.blood_group || "");
        const known = (patient.medical_conditions || []).filter((c) =>
          MEDICAL_CONDITION_OPTIONS.includes(c),
        );
        const custom = (patient.medical_conditions || []).filter(
          (c) => !MEDICAL_CONDITION_OPTIONS.includes(c),
        );
        setConditions(known);
        setOtherCondition(custom.join(", "));
        setEmergencyContactName(patient.emergency_contact_name || "");
        setEmergencyContactPhone(patient.emergency_contact_phone || "");
      }
      setLoading(false);
    };
    loadProfile();
  }, [navigate]);

  const toggleCondition = (condition) => {
    setConditions((prev) =>
      prev.includes(condition)
        ? prev.filter((c) => c !== condition)
        : [...prev, condition],
    );
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) return;

    const medicalConditions = [...conditions];
    if (otherCondition.trim()) {
      medicalConditions.push(
        ...otherCondition.split(",").map((s) => s.trim()).filter(Boolean),
      );
    }

    const { error } = await supabase
      .from("patients")
      .update({
        full_name: fullName,
        age: age ? parseInt(age, 10) : null,
        gender: gender || null,
        blood_group: bloodGroup || null,
        medical_conditions: medicalConditions.length ? medicalConditions : null,
        emergency_contact_name: emergencyContactName.trim() || null,
        emergency_contact_phone: emergencyContactPhone.trim() || null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", user.id);

    if (error) {
      toast("Could not save profile.", "error");
    } else {
      toast("Profile saved.", "success");
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/patient/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-surface pb-24">
        <PageHeader title="Profile" />
        <div className="p-4 space-y-3 max-w-md mx-auto">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
        </div>
        <PatientBottomNav />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface pb-24">
      <PageHeader title="Profile" subtitle="Keep your details up to date" />

      <form onSubmit={handleSave} className="p-4 space-y-4 max-w-md mx-auto">
        <Input
          label="Full Name"
          type="text"
          name="fullName"
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Age"
            type="number"
            name="age"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
          <div className="space-y-1">
            <label htmlFor="gender" className="block text-sm font-medium text-navy">
              Gender
            </label>
            <select
              id="gender"
              className={selectClassName}
              value={gender}
              onChange={(e) => setGender(e.target.value)}
            >
              <option value="">Select</option>
              <option value="Female">Female</option>
              <option value="Male">Male</option>
              <option value="Other">Other</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="bloodGroup" className="block text-sm font-medium text-navy">
            Blood Group
          </label>
          <select
            id="bloodGroup"
            className={selectClassName}
            value={bloodGroup}
            onChange={(e) => setBloodGroup(e.target.value)}
          >
            <option value="">Select</option>
            {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
              <option key={bg} value={bg}>
                {bg}
              </option>
            ))}
          </select>
        </div>

        <div>
          <p className="text-sm font-medium text-navy mb-2">Medical conditions</p>
          <div className="flex flex-wrap gap-2">
            {MEDICAL_CONDITION_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggleCondition(c)}
                className="min-h-touch"
                aria-pressed={conditions.includes(c)}
              >
                <Badge
                  variant={conditions.includes(c) ? "danger" : "default"}
                  className={cn(
                    "cursor-pointer min-h-touch px-3 py-2 normal-case tracking-normal",
                    !conditions.includes(c) && "border border-border",
                  )}
                >
                  {c}
                </Badge>
              </button>
            ))}
          </div>
          <Input
            label="Other conditions"
            type="text"
            name="otherCondition"
            className="mt-2"
            value={otherCondition}
            onChange={(e) => setOtherCondition(e.target.value)}
          />
        </div>

        <Input
          label="Emergency contact name"
          type="text"
          name="emergencyContactName"
          value={emergencyContactName}
          onChange={(e) => setEmergencyContactName(e.target.value)}
        />
        <Input
          label="Emergency contact phone"
          type="tel"
          name="emergencyContactPhone"
          value={emergencyContactPhone}
          onChange={(e) => setEmergencyContactPhone(e.target.value)}
        />

        <Button type="submit" variant="emergency" size="block" loading={saving}>
          Save Profile
        </Button>

        <Button
          type="button"
          onClick={handleLogout}
          variant="secondary"
          size="block"
        >
          <LogOut className="w-4 h-4" aria-hidden />
          Log Out
        </Button>
      </form>

      <PatientBottomNav />
    </div>
  );
}
