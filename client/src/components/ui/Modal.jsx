import { useEffect, useRef } from 'react';

function CloseIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

function getFocusable(container) {
  return Array.from(container.querySelectorAll(FOCUSABLE_SELECTOR));
}

export default function Modal({ open, title, onClose, children, submitting = false }) {
  const dialogRef = useRef(null);
  const previousFocusRef = useRef(null);
  const onCloseRef = useRef(onClose);
  const submittingRef = useRef(submitting);

  // A-19: keep the latest props in refs so the listeners below only depend on `open`
  // (callers pass inline arrows for onClose, which would otherwise churn the effect
  // and re-subscribe the keydown listener on every render).
  useEffect(() => {
    onCloseRef.current = onClose;
    submittingRef.current = submitting;
  });

  // Escape (unchanged behavior) + A-18 Tab focus trap, registered once per open.
  useEffect(() => {
    if (!open) return undefined;

    function handleKeyDown(event) {
      if (event.key === 'Escape') {
        if (!submittingRef.current) onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab') return;

      const dialog = dialogRef.current;
      if (!dialog) return;

      const focusables = getFocusable(dialog);
      if (focusables.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const active = document.activeElement;
      const isInside = dialog.contains(active);

      if (event.shiftKey) {
        if (!isInside || active === first || active === dialog) {
          event.preventDefault();
          last.focus();
        }
      } else if (!isInside || active === last || active === dialog) {
        event.preventDefault();
        first.focus();
      }
    }

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  // A-18: move focus into the dialog on open and restore it on close.
  useEffect(() => {
    if (!open) return undefined;

    previousFocusRef.current = document.activeElement;
    const dialog = dialogRef.current;
    if (dialog) dialog.focus();

    return () => {
      const previous = previousFocusRef.current;
      if (previous && typeof previous.focus === 'function' && document.contains(previous)) {
        previous.focus();
      }
    };
  }, [open]);

  if (!open) return null;

  const handleClose = submitting ? undefined : onClose;

  return (
    <div
      ref={dialogRef}
      tabIndex={-1}
      className="fixed inset-0 z-[60] flex items-center justify-center p-4 focus:outline-none"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="absolute inset-0 bg-black/50"
        onClick={handleClose}
        aria-hidden="true"
      />
      <div className="relative max-h-[90vh] w-full max-w-md overflow-y-auto rounded-card bg-surface p-6 shadow-card">
        <div className="mb-4 flex items-center justify-between gap-4 border-b border-line-soft pb-3">
          <h3 className="text-lg font-bold text-content">{title}</h3>
          <button
            type="button"
            onClick={handleClose}
            disabled={submitting}
            aria-label="إغلاق"
            className="rounded-control p-2 text-content-muted transition-colors hover:bg-bg hover:text-content disabled:opacity-50"
          >
            <CloseIcon />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}
