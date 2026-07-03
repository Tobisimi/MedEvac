import { useState } from "react";
import { supabase } from "../../lib/supabase";
import { useNavigate } from "react-router-dom";

export default function RiderLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    const { data, error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) {
      alert(error.message);
      setLoading(false);
      return;
    }

    const userId = data.user?.id;
    if (!userId) {
      alert("Login succeeded but no user ID was returned. Try again.");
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
      alert(
        `Could not read rider profile: ${riderError.message}\n\n` +
          "This is often caused by Row Level Security on the riders table. " +
          "Run supabase_fix_rider_login.sql in Supabase SQL Editor.",
      );
      setLoading(false);
      return;
    }

    if (!rider) {
      await supabase.auth.signOut();
      alert(
        "No rider profile exists for this login.\n\n" +
          `Your auth user ID is:\n${userId}\n\n` +
          "In Supabase: Table Editor → riders → add a row whose id column is exactly that ID " +
          "(copy it from Authentication → Users → your rider → User UID).\n\n" +
          "Or run supabase_fix_rider_login.sql for step-by-step help.",
      );
      setLoading(false);
      return;
    }

    if (!rider.is_verified) {
      await supabase.auth.signOut();
      alert(
        "Your account is pending verification by the MedEvac team.",
      );
      setLoading(false);
      return;
    }

    navigate("/rider");
    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg p-6 w-full max-w-md">
        <h1 className="text-2xl font-bold text-[#C0392B] text-center">
          MedEvac Rider
        </h1>
        <form onSubmit={handleLogin} className="space-y-3 mt-4">
          <input
            type="email"
            placeholder="Email"
            required
            className="w-full p-2 border rounded"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <input
            type="password"
            placeholder="Password"
            required
            className="w-full p-2 border rounded"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[#1A1A2E] text-white py-3 rounded font-bold min-h-[48px]"
          >
            {loading ? "Logging in..." : "Login as Rider"}
          </button>
        </form>
      </div>
    </div>
  );
}
