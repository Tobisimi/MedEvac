import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import AuthShell from "../../components/layout/AuthShell";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import Badge from "../../components/ui/Badge";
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
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  const toggleCondition = (condition) => {
    setConditions((prev) =>
      prev.includes(condition)
        ? prev.filter((c) => c !== condition)
        : [...prev, condition],
    );
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({
      email,
      password,
    });

    if (authError) {
      setError(authError.message);
      toast(authError.message, "error");
      setLoading(false);
      return;
    }

    if (!authData?.user?.id) {
      const msg = "Registration did not return a user ID. Please try again.";
      setError(msg);
      toast(msg, "error");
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
      const msg = `Registration failed: ${insertError.message}. No account was created. Please try again.`;
      setError(msg);
      toast(msg, "error");
      setLoading(false);
      return;
    }

    toast("Account created successfully", "success");
    navigate("/patient");
    setLoading(false);
  };

  return (
    <AuthShell
      title="Register"
      subtitle="Create your patient account"
      footer={
        <>
          Already have an account?{" "}
          <Link to="/patient/login" className="text-emergency font-medium">
            Login
          </Link>
        </>
      }
    >
      <form
        onSubmit={handleRegister}
        className="space-y-4 max-h-[60vh] overflow-y-auto pr-1"
      >
        <Input
          label="Email"
          type="email"
          name="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <Input
          label="Password"
          type="password"
          name="password"
          required
          hint="Minimum 6 characters"
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <Input
          label="Full Name"
          type="text"
          name="fullName"
          required
          autoComplete="name"
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
        />
        <Input
          label="Phone Number"
          type="tel"
          name="phoneNumber"
          required
          autoComplete="tel"
          value={phoneNumber}
          onChange={(e) => setPhoneNumber(e.target.value)}
        />

        <div className="grid grid-cols-2 gap-3">
          <Input
            label="Age"
            type="number"
            name="age"
            min="0"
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
          <p className="text-sm font-medium text-navy mb-2">
            Medical conditions (optional)
          </p>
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
            label="Other condition"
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

        {error && (
          <p className="text-sm text-emergency" role="alert">
            {error}
          </p>
        )}

        <Button type="submit" variant="emergency" size="block" loading={loading}>
          Register
        </Button>
      </form>
    </AuthShell>
  );
}
