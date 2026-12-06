export default function SearchInput({
  value,
  onChange,
  placeholder = 'ابحث...',
  className = '',
}) {
  return (
    <div className={`relative ${className}`}>
      <input
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label="بحث"
        className="w-full rounded-control border border-line bg-surface px-4 py-3 pe-11 ps-4 text-sm text-content placeholder:text-content-muted focus:border-primary focus:outline-none"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label="مسح البحث"
          className="absolute inset-y-0 start-auto end-3 my-auto flex h-7 w-7 items-center justify-center rounded-control text-content-muted transition-colors hover:bg-bg hover:text-content"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path
              d="M6 6l12 12M18 6L6 18"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
        </button>
      )}
    </div>
  );
}
