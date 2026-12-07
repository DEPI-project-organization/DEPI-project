export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="animate-fade-up mb-7 flex flex-wrap items-start justify-between gap-4">
      <div>
        <h1 className="text-3xl font-bold text-content">{title}</h1>
        {subtitle && <p className="mt-1 text-base text-content-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
