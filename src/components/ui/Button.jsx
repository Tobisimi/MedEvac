import { cn } from "../../lib/cn";

const VARIANTS = {
  emergency:
    "bg-emergency hover:bg-emergency-dark text-white font-bold shadow-elevated",
  primary: "bg-navy hover:bg-navy-light text-white font-semibold",
  secondary:
    "bg-surface-card border border-border text-navy hover:bg-surface-muted font-medium",
  success: "bg-success hover:opacity-90 text-white font-bold",
  ghost: "bg-transparent text-navy hover:bg-surface-muted font-medium",
  destructive:
    "bg-emergency/10 border border-emergency text-emergency hover:bg-emergency-light font-semibold",
};

const SIZES = {
  sm: "min-h-touch px-3 py-2 text-sm rounded-lg",
  md: "min-h-action px-4 py-3 text-base rounded-card",
  lg: "min-h-emergency px-6 py-4 text-lg rounded-card",
  block: "w-full min-h-action px-4 py-3 text-base rounded-card",
};

export default function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}) {
  return (
    <button
      type="button"
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-info",
        VARIANTS[variant],
        SIZES[size],
        className,
      )}
      {...props}
    >
      {loading ? (
        <>
          <span
            className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin"
            aria-hidden
          />
          <span>Please wait…</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
