import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { supabase } from "../../lib/supabase";
import { useToast } from "../../context/ToastContext";
import AuthShell from "../../components/layout/AuthShell";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";

export default function PatientLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    const { error: authError } = await supabase.auth.signInWithPassword({
      email,
      password,
    });
    if (authError) {
      setError(authError.message);
      toast(authError.message, "error");
    } else {
      navigate("/patient");
    }
    setLoading(false);
  };

  return (
    <AuthShell
      title="Login"
      subtitle="Sign in to request emergency help"
      footer={
        <>
          No account?{" "}
          <Link to="/patient/register" className="text-emergency font-medium">
            Register
          </Link>
        </>
      }
    >
      <form onSubmit={handleLogin} className="space-y-4">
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
          autoComplete="current-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={error || undefined}
        />
        <Button type="submit" variant="emergency" size="block" loading={loading}>
          Login
        </Button>
      </form>
    </AuthShell>
  );
}
