import Alert from './Alert';
import Button from './Button';

export function LoadingState({ label = 'جارٍ التحميل...' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10" role="status">
      <span className="h-8 w-8 animate-spin rounded-full border-4 border-line border-t-primary" />
      <p className="text-sm font-semibold text-content-muted">{label}</p>
    </div>
  );
}

export function EmptyState({ message = 'لا توجد بيانات لعرضها' }) {
  return <p className="py-8 text-center text-base text-content-muted">{message}</p>;
}

export function ErrorState({ message, onRetry }) {
  return (
    <div className="flex flex-col items-center gap-4 py-8">
      <Alert tone="danger" className="w-full text-center">
        {message || 'تعذر تحميل البيانات'}
      </Alert>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          إعادة المحاولة
        </Button>
      )}
    </div>
  );
}
