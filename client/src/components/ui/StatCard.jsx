import Card from './Card';

export default function StatCard({ value, label }) {
  return (
    <Card className="flex flex-col items-center justify-center gap-2 px-6 py-8">
      <span className="text-4xl font-extrabold text-content">{value}</span>
      <span className="text-base text-content-muted">{label}</span>
    </Card>
  );
}
