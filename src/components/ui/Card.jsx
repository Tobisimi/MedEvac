import { cn } from "../../lib/cn";

export default function Card({ className, children, padding = true, ...props }) {
  return (
    <div
      className={cn(
        "bg-surface-card border border-border rounded-card shadow-card",
        padding && "p-4",
        className,
      )}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardTitle({ className, children }) {
  return (
    <h2 className={cn("text-lg font-semibold text-navy", className)}>
      {children}
    </h2>
  );
}
