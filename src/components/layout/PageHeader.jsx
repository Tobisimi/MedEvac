import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { cn } from "../../lib/cn";

export default function PageHeader({
  title,
  subtitle,
  backTo,
  backLabel = "Back",
  variant = "emergency",
  children,
  className,
}) {
  const bg =
    variant === "navy"
      ? "bg-navy text-white"
      : variant === "plain"
        ? "bg-surface-card text-navy border-b border-border"
        : "bg-emergency text-white";

  return (
    <header className={cn(bg, "px-4 py-4", className)}>
      {backTo && (
        <Link
          to={backTo}
          className={cn(
            "inline-flex items-center gap-1 text-sm font-medium mb-2 opacity-90 hover:opacity-100",
            variant === "plain" && "text-info",
          )}
        >
          <ArrowLeft className="w-4 h-4" aria-hidden />
          {backLabel}
        </Link>
      )}
      <h1 className="text-xl font-bold tracking-tight">{title}</h1>
      {subtitle && (
        <p
          className={cn(
            "text-sm mt-1",
            variant === "plain" ? "text-muted" : "opacity-90",
          )}
        >
          {subtitle}
        </p>
      )}
      {children}
    </header>
  );
}
