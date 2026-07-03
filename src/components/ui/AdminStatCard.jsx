export default function AdminStatCard({ label, value }) {
  return (
    <div className="bg-surface-card border border-border rounded-card shadow-card p-4">
      <p className="text-sm text-muted font-medium">{label}</p>
      <p className="text-3xl font-bold text-navy mt-1 tabular-nums">{value}</p>
    </div>
  );
}
