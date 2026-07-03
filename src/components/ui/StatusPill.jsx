import { cn } from "../../lib/cn";

const STATUS_MAP = {
  pending: { label: "Pending", variant: "warning" },
  accepted: { label: "Accepted", variant: "info" },
  picked_up: { label: "Picked up", variant: "info" },
  dropped_off: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "danger" },
  available: { label: "On duty", variant: "success" },
  unavailable: { label: "Off duty", variant: "default" },
  on_trip: { label: "On trip", variant: "info" },
  suspended: { label: "Suspended", variant: "danger" },
  green: { label: "Covered", variant: "success" },
  yellow: { label: "Partial", variant: "warning" },
  red: { label: "Uncovered", variant: "danger" },
};

const VARIANT_CLASSES = {
  success: "bg-success-light text-success border-success/30",
  warning: "bg-warning-light text-warning border-warning/30",
  danger: "bg-emergency-light text-emergency-dark border-emergency/30",
  info: "bg-info-light text-info border-info/30",
  default: "bg-surface-muted text-muted-foreground border-border",
};

export default function StatusPill({ status, label, className }) {
  const config = STATUS_MAP[status] || {
    label: label || status,
    variant: "default",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border",
        VARIANT_CLASSES[config.variant],
        className,
      )}
    >
      <span
        className="w-1.5 h-1.5 rounded-full bg-current opacity-80"
        aria-hidden
      />
      {label || config.label}
    </span>
  );
}
