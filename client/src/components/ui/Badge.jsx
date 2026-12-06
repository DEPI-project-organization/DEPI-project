const TONE_CLASSES = {
  info: 'bg-info-bg text-info-text',
  warning: 'bg-warning-bg text-warning-text',
  success: 'bg-success-bg text-success-text',
  danger: 'bg-danger-bg text-danger-text',
};

export default function Badge({ tone = 'info', children, className = '' }) {
  return (
    <span
      className={`inline-flex items-center rounded-badge px-3 py-1 text-xs font-semibold ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}
