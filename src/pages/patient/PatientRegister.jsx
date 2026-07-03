import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";

const MEDICAL_CONDITION_OPTIONS = [
  "Asthma",
  "Hypertension",
  "Diabetes",
  "Pregnancy",
  "Epilepsy",
  "Allergies",
];

export default function PatientRegister() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [age, setAge] = useState("");
  const [gender, setGender] = useState("");
  const [bloodGroup, setBloodGroup] = useState("");
  const [conditions, setConditions] = useState([]);
  const [otherCondition, setOtherCondition] = useState("");
  const [emergencyContactName, setEmergencyContactName] = useState("");
  const [emergencyContactPhone, setEmergencyContactPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const toggleCondition = (condition) => {
    setConditions((prev) =>
      prev.includes(condition)
        ? prev.filter((c) => c !== condition)
        : [...prev, condition],
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      alert(authError.message);
      setLoading(false);
      return;
    }

    if (!authData?.user?.id) {
      alert("Registration did not return a user ID. Please try again.");
      setLoading(false);
      return;
    }

    const medicalConditions = [...conditions];
    if (otherCondition.trim()) {
      medicalConditions.push(otherCondition.trim());
    }

    const patientPayload = {
      id: authData.user.id,
      full_name: fullName,
      phone_number: phoneNumber,
    };
    if (age) patientPayload.age = parseInt(age, 10);
    if (gender) patientPayload.gender = gender;
    if (bloodGroup) patientPayload.blood_group = bloodGroup;
    if (medicalConditions.length) {
      patientPayload.medical_conditions = medicalConditions;
    }
    if (emergencyContactName.trim()) {
      patientPayload.emergency_contact_name = emergencyContactName.trim();
    }
    if (emergencyContactPhone.trim()) {
      patientPayload.emergency_contact_phone = emergencyContactPhone.trim();
    }

    const { error: insertError } = await supabase
      .from("patients")
      .insert(patientPayload);

    if (insertError) {
      await supabase.auth.signOut();
      alert(
        `Registration failed: ${insertError.message}. No account was created. Please try again.`,
      );
      setLoading(false);
      return;
    }

    navigate("/patient");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg p-6 w-full max-w-md max-h-[90vh] overflow-y-auto">
        <h1 className="text-2xl font-bold text-[#C0392B] text-center">MedEvac</h1>
        <h2 className="text-xl text-center mb-4">Register</h2>
        <form onSubmit={handleRegister} className="space-y-3">
          <input
            type="email"
            placeholder="Email *"
            required
            className="w-full p-2 border rounded"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password (min 6 chars) *"
            required
            className="w-full p-2 border rounded"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <input
            type="text"
            placeholder="Full Name *"
            required
            className="w-full p-2 border rounded"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          <input
            type="tel"
            placeholder="Phone Number *"
            required
            className="w-full p-2 border rounded"
            value={phoneNumber}
            onChange={(e) => setPhoneNumber(e.target.value)}
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              placeholder="Age"
              min="0"
              className="w-full p-2 border rounded"
              value={age}
              onChange={(e) => setAge(e.target.value)}
            />
            <select
              className="w-full p-2 border rounded"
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
            className="w-full p-2 border rounded"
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
            <p className="text-sm font-medium mb-1">Medical conditions (optional)</p>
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
              placeholder="Other condition"
              className="w-full p-2 border rounded mt-2"
              value={otherCondition}
              onChange={(e) => setOtherCondition(e.target.value)}
            />
          </div>
          <input
            type="text"
            placeholder="Emergency contact name"
            className="w-full p-2 border rounded"
            value={emergencyContactName}
            onChange={(e) => setEmergencyContactName(e.target.value)}
          />
          <input
            type="tel"
            placeholder="Emergency contact phone"
            className="w-full p-2 border rounded"
            value={emergencyContactPhone}
            onChange={(e) => setEmergencyContactPhone(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#C0392B] text-white py-3 rounded font-bold min-h-[48px]"
          >
            {loading ? "Creating account..." : "Register"}
          </button>
        </form>
        <p className="text-center mt-4">
          Already have an account?{" "}
          <a href="/patient/login" className="text-red-600">
            Login
          </a>
        </p>
      </div>
    </div>
  );
}
