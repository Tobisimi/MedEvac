import { cn } from "../../lib/cn";

export default function Input({
  label,
  id,
  error,
  hint,
  className,
  inputClassName,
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
      <input
        id={inputId}
        required={required}
        aria-invalid={error ? "true" : undefined}
        aria-describedby={
          error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined
        }
        className={cn(
          "w-full min-h-touch px-3 py-2 rounded-lg border border-border bg-surface-card text-navy placeholder:text-muted",
          "focus:border-info focus:ring-1 focus:ring-info",
          error && "border-emergency focus:border-emergency focus:ring-emergency",
          inputClassName,
        )}
        {...props}
      />
      {hint && !error && (
        <p id={`${inputId}-hint`} className="text-xs text-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${inputId}-error`} className="text-sm text-emergency" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}
