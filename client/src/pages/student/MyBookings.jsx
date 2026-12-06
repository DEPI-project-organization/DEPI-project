import { useState } from 'react';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import PageHeader from '../../components/ui/PageHeader';
import FilterPills from '../../components/ui/FilterPills';
import Alert from '../../components/ui/Alert';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import {
  RESERVATION_STATUSES,
  RESERVATION_STATUS_FILTERS,
  RESERVATION_STATUS_FILTER_TO_API,
} from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchBookings, cancelBooking } from '../../services/bookings';
import { getApiErrorMessage } from '../../utils/apiError';

export default function MyBookings() {
  const toast = useToast();
  const [filter, setFilter] = useState('الكل');
  const [pendingCancel, setPendingCancel] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const { loading, error, data: reservations, retry } = useApiResource(({ signal }) =>
    fetchBookings({ status: RESERVATION_STATUS_FILTER_TO_API[filter], signal })
  );

  const visible = reservations || [];
  const submitting = cancellingId !== null;

  function changeFilter(option) {
    if (option === filter) return;
    setFilter(option);
    retry();
  }

  function openCancelConfirmation(booking) {
    if (submitting) return;
    setActionError('');
    setPendingCancel(booking);
  }

  function closeCancelConfirmation() {
    if (submitting) return;
    setPendingCancel(null);
  }

  async function handleCancel(booking) {
    if (cancellingId) return;

    setCancellingId(booking.id);
    setActionError('');

    try {
      await cancelBooking(booking.id);
      toast.success('تم إلغاء الحجز بنجاح');
      setPendingCancel(null);
      retry();
    } catch (caughtError) {
      setActionError(getApiErrorMessage(caughtError));
    } finally {
      setCancellingId(null);
    }
  }

  return (
    <>
      <PageHeader title="حجوزاتي" subtitle="جميع حجوزاتك للقاعات" />

      {actionError && <Alert className="mb-5">{actionError}</Alert>}

      <FilterPills
        options={RESERVATION_STATUS_FILTERS}
        value={filter}
        onChange={changeFilter}
        className="mb-6"
      />

      <CardSection className="pb-8 pt-6">
        {loading && <LoadingState label="جارٍ تحميل حجوزاتك..." />}
        {error && <ErrorState message={error} onRetry={retry} />}

        {!loading && !error && visible.length === 0 && (
          <EmptyState message="لا توجد حجوزات مطابقة" />
        )}

        {!loading &&
          !error &&
          visible.length > 0 &&
          visible.map((reservation) => (
            <ListRow key={reservation.id}>
              <span className="min-w-0">
                <span className="block text-base text-content">
                  {reservation.roomName} - {reservation.date} {reservation.startTime}-
                  {reservation.endTime}
                </span>
                {reservation.status === 'rejected' && reservation.rejectReason && (
                  <span className="mt-1 block text-sm text-content-muted">
                    سبب الرفض: {reservation.rejectReason}
                  </span>
                )}
                {reservation.status === 'cancelled' && reservation.rejectReason && (
                  <span className="mt-1 block text-sm text-content-muted">
                    سبب الإلغاء: {reservation.rejectReason}
                  </span>
                )}
              </span>

              <span className="flex shrink-0 items-center gap-3">
                {reservation.status === 'pending' && (
                  <Button
                    variant="secondary"
                    className="px-5 py-2.5"
                    disabled={submitting}
                    onClick={() => openCancelConfirmation(reservation)}
                  >
                    إلغاء
                  </Button>
                )}
                <Badge tone={(RESERVATION_STATUSES[reservation.status] || { tone: 'neutral' }).tone}>
                  {(RESERVATION_STATUSES[reservation.status] || { label: reservation.status }).label}
                </Badge>
              </span>
            </ListRow>
          ))}
      </CardSection>

      <Modal
        open={Boolean(pendingCancel)}
        title="تأكيد إلغاء الحجز"
        onClose={closeCancelConfirmation}
        submitting={submitting}
      >
        {pendingCancel && (
          <>
            <p className="text-base leading-7 text-content">
              هل أنت متأكد من إلغاء حجز {pendingCancel.roomName} بتاريخ {pendingCancel.date} من{' '}
              {pendingCancel.startTime} إلى {pendingCancel.endTime}؟
            </p>
            <p className="mt-3 text-sm leading-6 text-content-muted">
              سيتم إلغاء الحجز مع الاحتفاظ بسجله في النظام، وسيظهر ضمن حجوزاتك كحجز ملغي.
            </p>

            {actionError && <Alert className="mt-4">{actionError}</Alert>}

            <div className="mt-5 flex items-center gap-3">
              <Button
                variant="primary"
                onClick={() => handleCancel(pendingCancel)}
                disabled={submitting}
              >
                {submitting ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء'}
              </Button>
              <Button variant="secondary" onClick={closeCancelConfirmation} disabled={submitting}>
                تراجع
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
