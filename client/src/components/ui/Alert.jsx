const TONE_CLASSES = {
  danger: 'bg-danger-bg text-danger-text',
  success: 'bg-success-bg text-success-text',
  info: 'bg-info-bg text-info-text',
  warning: 'bg-warning-bg text-warning-text',
};

export default function Alert({ tone = 'danger', children, className = '' }) {
  if (!children) return null;

  return (
    <div
      role="alert"
      className={`rounded-control px-4 py-3 text-sm font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </div>
  );
}
