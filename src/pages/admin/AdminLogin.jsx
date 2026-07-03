import { useNavigate } from "react-router-dom";

export default function AdminLogin() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-100 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg p-6 w-full max-w-md text-center">
        <h1 className="text-2xl font-bold text-[#1A1A2E]">MedEvac Admin</h1>
        <p className="text-gray-600 mt-2 text-sm">
          Admin authentication will be configured for production. For the demo,
          continue to the dashboard.
        </p>
        <button
          onClick={() => navigate("/admin")}
          className="mt-4 w-full bg-[#C0392B] text-white py-3 rounded font-bold"
        >
          Enter Dashboard
        </button>
      </div>
    </div>
  );
}
