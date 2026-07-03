import { useNavigate } from "react-router-dom";
import AuthShell from "../../components/layout/AuthShell";
import Button from "../../components/ui/Button";

export default function AdminLogin() {
  const navigate = useNavigate();

  return (
    <AuthShell
      title="Admin access"
      subtitle="Operations dashboard for MedEvac staff"
    >
      <p className="text-sm text-muted mb-4">
        Admin authentication will be configured for production. For the demo,
        continue to the dashboard.
      </p>
      <Button
        variant="emergency"
        size="block"
        onClick={() => navigate("/admin")}
      >
        Enter dashboard
      </Button>
    </AuthShell>
  );
}
