import { useState, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";

const MEDICAL_CONDITION_OPTIONS = [
  "Asthma",
  "Hypertension",
  "Diabetes",
  "Pregnancy",
  "Epilepsy",
  "Allergies",
];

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
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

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
    setMessage("");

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

    setMessage(error ? "Could not save profile." : "Profile saved.");
    setSaving(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate("/patient/login");
  };

  if (loading) {
    return <div className="p-4">Loading profile...</div>;
  }

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <div className="bg-[#C0392B] text-white p-4">
        <h1 className="text-xl font-bold">Profile</h1>
      </div>
      <form onSubmit={handleSave} className="p-4 space-y-3 max-w-md mx-auto">
        <input
          type="text"
          placeholder="Full Name"
          required
          className="w-full p-2 border rounded bg-white"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="number"
            placeholder="Age"
            className="w-full p-2 border rounded bg-white"
            value={age}
            onChange={(e) => setAge(e.target.value)}
          />
          <select
            className="w-full p-2 border rounded bg-white"
            value={gender}
            onChange={(e) => setGender(e.target.value)}
          >
            <option value="">Gender</option>
            <option value="Female">Female</option>
            <option value="Male">Male</option>
            <option value="Other">Other</option>
          </select>
        </div>
        <select
          className="w-full p-2 border rounded bg-white"
          value={bloodGroup}
          onChange={(e) => setBloodGroup(e.target.value)}
        >
          <option value="">Blood Group</option>
          {["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"].map((bg) => (
            <option key={bg} value={bg}>
              {bg}
            </option>
          ))}
        </select>
        <div>
          <p className="text-sm font-medium mb-1">Medical conditions</p>
          <div className="flex flex-wrap gap-2">
            {MEDICAL_CONDITION_OPTIONS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => toggleCondition(c)}
                className={`px-2 py-1 rounded text-sm border ${
                  conditions.includes(c)
                    ? "bg-red-100 border-red-400"
                    : "bg-white"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          <input
            type="text"
            placeholder="Other conditions"
            className="w-full p-2 border rounded mt-2 bg-white"
            value={otherCondition}
            onChange={(e) => setOtherCondition(e.target.value)}
          />
        </div>
        <input
          type="text"
          placeholder="Emergency contact name"
          className="w-full p-2 border rounded bg-white"
          value={emergencyContactName}
          onChange={(e) => setEmergencyContactName(e.target.value)}
        />
        <input
          type="tel"
          placeholder="Emergency contact phone"
          className="w-full p-2 border rounded bg-white"
          value={emergencyContactPhone}
          onChange={(e) => setEmergencyContactPhone(e.target.value)}
        />
        <button
          type="submit"
          disabled={saving}
          className="w-full bg-[#C0392B] text-white py-3 rounded font-bold"
        >
          {saving ? "Saving..." : "Save Profile"}
        </button>
        {message && <p className="text-sm text-center">{message}</p>}
        <button
          type="button"
          onClick={handleLogout}
          className="w-full bg-gray-600 text-white py-2 rounded"
        >
          Log Out
        </button>
      </form>

      <div className="fixed bottom-0 w-full bg-white border-t flex justify-around p-3">
        <NavItem icon="🏠" label="Home" to="/patient" />
        <NavItem icon="🤖" label="AI Assistant" to="/patient/ai-assistant" />
        <NavItem icon="📋" label="Ride History" to="/patient/history" />
        <NavItem icon="👤" label="Profile" to="/patient/profile" active />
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
