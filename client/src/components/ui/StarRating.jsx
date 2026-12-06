export default function StarRating({ value = 0, onChange }) {
  return (
    <div className="flex items-center gap-1" role="radiogroup" aria-label="تقييم البلاغ">
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`التقييم ${star} من 5`}
          onClick={() => onChange(star)}
          className={`px-1 text-3xl leading-none transition-transform hover:scale-110 ${
            star <= value ? 'text-primary' : 'text-content-muted'
          }`}
        >
          {star <= value ? '★' : '☆'}
        </button>
      ))}
    </div>
  );
}
