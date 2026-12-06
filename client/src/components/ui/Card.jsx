// ===== FILE: client/src/components/ui/Card.jsx =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

export default function Card({ children, className = '' }) {
  return (
    <div
      className={`animate-fade-up hover-lift rounded-card bg-surface shadow-card ${className}`}
    >
      {children}
    </div>
  );
}

export function CardSection({ title, children, className = '' }) {
  return (
    <Card className={`p-6 ${className}`}>
      {title && (
        <h3 className="mb-4 border-b border-line-soft pb-3 text-lg font-bold text-content">
          {title}
        </h3>
      )}
      {children}
    </Card>
  );
}
