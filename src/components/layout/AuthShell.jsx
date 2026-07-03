import Card from "../ui/Card";

export default function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="min-h-screen bg-surface flex flex-col items-center justify-center p-4">
      <main className="w-full max-w-md">
        <div className="text-center mb-6">
          <div
            className="inline-flex items-center justify-center w-14 h-14 rounded-card bg-emergency text-white text-2xl font-bold mb-3"
            aria-hidden
          >
            M
          </div>
          <h1 className="text-2xl font-bold text-navy">MedEvac</h1>
          <p className="text-muted text-sm mt-1">{subtitle}</p>
        </div>
        <Card>
          <h2 className="text-lg font-semibold text-navy mb-4">{title}</h2>
          {children}
        </Card>
        {footer && <div className="text-center mt-4 text-sm">{footer}</div>}
      </main>
    </div>
  );
}
