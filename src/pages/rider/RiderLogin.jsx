import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";
import AuthShell from "../../components/layout/AuthShell";
import Input from "../../components/ui/Input";
import Button from "../../components/ui/Button";
import { useToast } from "../../context/ToastContext";

export default function RiderLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      toast(error.message, "error");
      setLoading(false);
      return;
    }

    const userId = data.user?.id;
    if (!userId) {
      toast("Login succeeded but no user ID was returned. Try again.", "error");
      setLoading(false);
      return;
    }

    const { data: rider, error: riderError } = await supabase
      .from("riders")
      .select("is_verified")
      .eq("id", userId)
      .maybeSingle();

    if (riderError) {
      await supabase.auth.signOut();
      toast(
        `Could not read rider profile: ${riderError.message}. This is often caused by Row Level Security on the riders table. Run supabase_fix_rider_login.sql in Supabase SQL Editor.`,
        "error",
      );
      setLoading(false);
      return;
    }

    if (!rider) {
      await supabase.auth.signOut();
      toast(
        `No rider profile exists for this login. Your auth user ID is ${userId}. In Supabase: Table Editor → riders → add a row whose id column matches that ID. Or run supabase_fix_rider_login.sql for step-by-step help.`,
        "error",
        8000,
      );
      setLoading(false);
      return;
    }

    if (!rider.is_verified) {
      await supabase.auth.signOut();
      toast(
        "Your account is pending verification by the MedEvac team.",
        "warning",
      );
      setLoading(false);
      return;
    }

    navigate("/rider");
    setLoading(false);
  };

  return (
    <AuthShell title="Rider login" subtitle="Sign in to receive emergency dispatches">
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
        />
        <Button
          type="submit"
          variant="primary"
          size="block"
          loading={loading}
          disabled={loading}
        >
          Login as rider
        </Button>
      </form>
    </AuthShell>
  );
}
