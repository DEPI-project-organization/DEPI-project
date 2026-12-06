export default function OptionCard({ selected = false, title, subtitle, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`w-full rounded-card bg-surface px-6 py-5 text-right shadow-card transition-colors ${
        selected ? 'ring-2 ring-primary' : 'hover:ring-1 hover:ring-line'
      }`}
    >
      <span className="block text-base font-bold text-content">{title}</span>
      {subtitle && <span className="mt-1 block text-sm text-content-muted">{subtitle}</span>}
    </button>
  );
}
