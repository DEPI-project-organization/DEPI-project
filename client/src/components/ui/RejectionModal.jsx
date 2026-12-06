import { useState } from 'react';
import Modal from './Modal';
import Button from './Button';
import Alert from './Alert';
import { TextArea } from './FormFields';

export default function RejectionModal({
  open,
  title = 'سبب الرفض',
  confirmLabel = 'تأكيد الرفض',
  submitting = false,
  error = '',
  maxLength,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState('');
  const [fieldError, setFieldError] = useState('');

  function handleConfirm() {
    if (!reason.trim()) {
      setFieldError('الرجاء إدخال سبب الرفض');
      return;
    }

    if (maxLength && reason.trim().length > maxLength) {
      setFieldError(`سبب الرفض لا يتجاوز ${maxLength} حرف`);
      return;
    }

    onConfirm(reason.trim());
  }

  return (
    <Modal open={open} title={title} onClose={onCancel} submitting={submitting}>
      <Alert className="mb-4">{error}</Alert>

      <TextArea
        label="سبب الرفض"
        placeholder="يظهر للطالب عند اختيار رفض"
        rows={4}
        value={reason}
        maxLength={maxLength}
        onChange={(event) => {
          setReason(event.target.value);
          setFieldError('');
        }}
        error={fieldError}
      />

      <div className="mt-5 flex items-center gap-3">
        <Button variant="primary" onClick={handleConfirm} disabled={submitting}>
          {submitting ? 'جارٍ الحفظ...' : confirmLabel}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={submitting}>
          إلغاء
        </Button>
      </div>
    </Modal>
  );
}
