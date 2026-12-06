import { useEffect, useRef } from 'react';
import Modal from './Modal';
import Alert from './Alert';
import { buttonClassName } from './buttonStyles';

export default function ConfirmModal({
  open,
  title = 'تأكيد الإجراء',
  message,
  confirmLabel = 'تأكيد',
  cancelLabel = 'تراجع',
  submitting = false,
  error = '',
  onConfirm,
  onCancel,
}) {
  const confirmRef = useRef(null);

  useEffect(() => {
    if (!open || submitting) return;
    confirmRef.current?.focus();
  }, [open, submitting]);

  return (
    <Modal open={open} title={title} onClose={onCancel} submitting={submitting}>
      <p className="text-base leading-7 text-content">{message}</p>

      {error && <Alert className="mt-4">{error}</Alert>}

      <div className="mt-5 flex items-center gap-3">
        <button
          ref={confirmRef}
          type="button"
          className={buttonClassName('primary')}
          onClick={onConfirm}
          disabled={submitting}
        >
          {submitting ? 'جارٍ التنفيذ...' : confirmLabel}
        </button>
        <button
          type="button"
          className={buttonClassName('secondary')}
          onClick={onCancel}
          disabled={submitting}
        >
          {cancelLabel}
        </button>
      </div>
    </Modal>
  );
}
