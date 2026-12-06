import { useCallback, useEffect, useMemo, useState } from 'react';
import { ToastContext } from './toast-context';

const TONE_CLASSES = {
  success: 'bg-success-bg text-success-text',
  danger: 'bg-danger-bg text-danger-text',
  warning: 'bg-warning-bg text-warning-text',
  info: 'bg-info-bg text-info-text',
};

let lastToastId = 0;

function ToastItem({ toast, onDismiss }) {
  useEffect(() => {
    const timer = setTimeout(() => onDismiss(toast.id), toast.duration);
    return () => clearTimeout(timer);
  }, [toast.id, toast.duration, onDismiss]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={`pointer-events-auto flex items-start gap-3 rounded-control px-4 py-3 text-sm font-semibold shadow-card ${
        TONE_CLASSES[toast.tone] || TONE_CLASSES.info
      }`}
    >
      <span className="flex-1 leading-6">{toast.message}</span>
      <button
        type="button"
        aria-label="إغلاق التنبيه"
        onClick={() => onDismiss(toast.id)}
        className="shrink-0 rounded-control p-1 transition-opacity hover:opacity-70"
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
    </div>
  );
}

export function ToastProvider({ children, duration = 4000 }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const show = useCallback(
    (message, tone = 'info') => {
      const text = typeof message === 'string' ? message.trim() : '';
      if (!text) return;
      lastToastId += 1;
      const id = lastToastId;
      setToasts((current) => [...current, { id, message: text, tone, duration }]);
    },
    [duration]
  );

  const value = useMemo(
    () => ({
      show,
      success: (message) => show(message, 'success'),
      error: (message) => show(message, 'danger'),
      warning: (message) => show(message, 'warning'),
      info: (message) => show(message, 'info'),
      dismiss,
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 end-4 z-[70] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-3">
        {toasts.map((toast) => (
          <ToastItem key={toast.id} toast={toast} onDismiss={dismiss} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}
