import { cn } from "../../lib/cn";

const VARIANTS = {
  default: "bg-surface-muted text-muted-foreground",
  success: "bg-success-light text-success",
  warning: "bg-warning-light text-warning",
  danger: "bg-emergency-light text-emergency-dark",
  info: "bg-info-light text-info",
  navy: "bg-navy text-white",
};

export default function Badge({ variant = "default", className, children }) {
  return (
    <span
      className={cn(
        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold uppercase tracking-wide",
        VARIANTS[variant],
        className,
      )}
    >
      {children}
    </span>
  );
}
