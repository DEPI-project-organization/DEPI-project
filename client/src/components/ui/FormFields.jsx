export function FieldLabel({ children }) {
  return (
    <span className="mb-2 block text-base font-bold text-content">{children}</span>
  );
}

export function TextInput({ label, error, className = '', ...props }) {
  const borderClasses = error ? 'border-danger-text' : 'border-line';

  return (
    <label className={`block ${className}`}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <input
        aria-invalid={error ? 'true' : undefined}
        className={`w-full rounded-control border ${borderClasses} bg-surface px-4 py-3 text-sm text-content placeholder:text-content-muted focus:border-primary focus:outline-none`}
        {...props}
      />
      {error && <span className="mt-1 block text-sm font-semibold text-danger-text">{error}</span>}
    </label>
  );
}

export function TextArea({
  label,
  rows = 4,
  borderless = false,
  error,
  className = '',
  ...props
}) {
  const borderClasses = borderless
    ? 'border-0 bg-transparent px-0 py-0 focus:ring-0'
    : error
      ? 'border border-danger-text bg-surface px-4 py-3 focus:border-primary focus:outline-none'
      : 'border border-line bg-surface px-4 py-3 focus:border-primary focus:outline-none';

  return (
    <label className={`block ${className}`}>
      {label && <FieldLabel>{label}</FieldLabel>}
      <textarea
        rows={rows}
        aria-invalid={error ? 'true' : undefined}
        className={`w-full resize-none rounded-control text-sm text-content placeholder:text-content-muted ${borderClasses}`}
        {...props}
      />
      {error && <span className="mt-1 block text-sm font-semibold text-danger-text">{error}</span>}
    </label>
  );
}
