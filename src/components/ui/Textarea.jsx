import { cn } from "../../lib/cn";

export default function Textarea({
  label,
  id,
  error,
  className,
  required,
  ...props
}) {
  const inputId = id || props.name;

  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <label htmlFor={inputId} className="block text-sm font-medium text-navy">
          {label}
          {required && <span className="text-emergency ml-0.5">*</span>}
        </label>
      )}
      <textarea
        id={inputId}
        required={required}
        aria-invalid={error ? "true" : undefined}
        className={cn(
          "w-full px-3 py-2 rounded-lg border border-border bg-surface-card text-navy placeholder:text-muted min-h-[100px]",
          error && "border-emergency",
        )}
        {...props}
      />
      {error && (
        <p className="text-sm text-emergency" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
