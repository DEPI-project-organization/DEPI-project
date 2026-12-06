function CheckIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <path
        d="M5 13l4 4L19 7"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export default function FilterPills({ options, value, onChange, className = '', disabledOptions = [] }) {
  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      {options.map((option) => {
        const isSelected = option === value;
        const isDisabled = disabledOptions.includes(option);
        return (
          <button
            key={option}
            type="button"
            disabled={isDisabled}
            aria-pressed={isSelected}
            onClick={() => {
              if (!isDisabled) onChange(option);
            }}
            className={`inline-flex items-center gap-1.5 rounded-control px-6 py-2.5 text-sm font-semibold transition-colors ${
              isDisabled
                ? 'cursor-not-allowed border border-line bg-bg text-content-muted opacity-60'
                : isSelected
                  ? 'bg-primary text-white'
                  : 'border border-line bg-surface text-content hover:bg-bg'
            }`}
          >
            {isSelected && <CheckIcon />}
            {option}
          </button>
        );
      })}
    </div>
  );
}
