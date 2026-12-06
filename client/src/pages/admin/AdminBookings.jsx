import { useEffect, useRef, useState } from 'react';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import Button from '../../components/ui/Button';
import Modal from '../../components/ui/Modal';
import ConfirmModal from '../../components/ui/ConfirmModal';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import RejectionModal from '../../components/ui/RejectionModal';
import SearchInput from '../../components/ui/SearchInput';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import {
  ANNOUNCEMENT_TYPES,
  BOOKING_REQUEST_STATUSES,
} from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import { fetchBookings, approveBooking, rejectBooking, cancelBooking } from '../../services/bookings';
import { fetchReviewAnnouncements } from '../../services/announcements';
import { getApiErrorMessage } from '../../utils/apiError';

export default function AdminBookings() {
  const toast = useToast();
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput).trim();

  const { loading, error, data, retry } = useApiResource(({ signal }) =>
    fetchBookings({ search, signal })
  );

  const pendingAnnouncementsResource = useApiResource(({ signal }) =>
    fetchReviewAnnouncements({ status: 'pending', signal })
  );

  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);
  const [pendingCancel, setPendingCancel] = useState(null);
  const [pendingApproveId, setPendingApproveId] = useState(null);
  const [approveError, setApproveError] = useState('');
  const [rejectingId, setRejectingId] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState('');

  const requests = data || [];
  const pendingAnnouncements = pendingAnnouncementsResource.data || [];
  const cancelling = actionBusy && pendingCancel !== null;
  const isSearching = search.length > 0;

  const firstSearch = useRef(true);
  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
      return;
    }
    retry();
  }, [search, retry]);

  function openApproveConfirmation(id) {
    if (actionBusy) return;
    setActionError('');
    setApproveError('');
    setPendingApproveId(id);
  }

  function closeApproveConfirmation() {
    if (actionBusy) return;
    setPendingApproveId(null);
    setApproveError('');
  }

  async function confirmApprove() {
    if (actionBusy || pendingApproveId === null) return;

    setActionBusy(true);
    setApproveError('');

    try {
      await approveBooking(pendingApproveId);
      setPendingApproveId(null);
      toast.success('تم قبول طلب الحجز.');
      retry();
    } catch (caughtError) {
      setApproveError(getApiErrorMessage(caughtError));
    } finally {
      setActionBusy(false);
    }
  }

  function openCancelConfirmation(request) {
    if (actionBusy) return;
    setActionError('');
    setPendingCancel(request);
  }

  function closeCancelConfirmation() {
    if (actionBusy) return;
    setPendingCancel(null);
  }

  async function confirmCancel() {
    if (actionBusy || !pendingCancel) return;

    setActionBusy(true);
    setActionError('');

    try {
      await cancelBooking(pendingCancel.id);
      toast.success('تم إلغاء الحجز.');
      setPendingCancel(null);
      retry();
    } catch (caughtError) {
      setActionError(getApiErrorMessage(caughtError));
    } finally {
      setActionBusy(false);
    }
  }

  async function confirmReject(reason) {
    if (rejecting) return;

    setRejecting(true);
    setRejectError('');

    try {
      await rejectBooking(rejectingId, reason);
      toast.success('تم رفض طلب الحجز وتسجيل السبب.');
      setActionError('');
      setRejectingId(null);
      retry();
    } catch (caughtError) {
      setRejectError(getApiErrorMessage(caughtError));
    } finally {
      setRejecting(false);
    }
  }

  return (
    <>
      <PageHeader title="طلبات الحجز والإعلانات" subtitle="راجع الطلبات الواردة" />

      {actionError && <Alert className="mb-5">{actionError}</Alert>}

      <SearchInput
        value={searchInput}
        onChange={setSearchInput}
        placeholder="ابحث باسم الطالب أو القاعة أو التاريخ..."
        className="mb-6 max-w-xl"
      />

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CardSection title="طلبات حجز القاعات">
          {loading && <LoadingState label="جارٍ تحميل طلبات الحجز..." />}
          {error && <ErrorState message={error} onRetry={retry} />}
          {!loading && !error && requests?.length === 0 && (
            <EmptyState
              message={isSearching ? 'لا توجد نتائج مطابقة لبحثك' : 'لا توجد طلبات حجز'}
            />
          )}

          {!loading &&
            !error &&
            requests?.length > 0 &&
            requests.map((request) => (
              <ListRow key={request.id}>
                <span className="min-w-0">
                  <span className="block text-base text-content">
                    {request.userName} - {request.roomName} - {request.date}{' '}
                    {request.startTime}-{request.endTime}
                  </span>
                  {request.status === 'rejected' && request.rejectReason && (
                    <span className="mt-1 block text-sm text-content-muted">
                      سبب الرفض: {request.rejectReason}
                    </span>
                  )}
                  {request.status === 'cancelled' && request.rejectReason && (
                    <span className="mt-1 block text-sm text-content-muted">
                      سبب الإلغاء: {request.rejectReason}
                    </span>
                  )}
                </span>

                {request.status === 'pending' ? (
                  <span className="flex shrink-0 items-center gap-3">
                    <Button
                      variant="primary"
                      className="px-5 py-2.5"
                      disabled={actionBusy}
                      onClick={() => openApproveConfirmation(request.id)}
                    >
                      قبول
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-5 py-2.5"
                      disabled={actionBusy}
                      onClick={() => {
                        setRejectingId(request.id);
                        setRejectError('');
                      }}
                    >
                      رفض
                    </Button>
                  </span>
                ) : (
                  <span className="flex shrink-0 items-center gap-3">
                    <Badge tone={BOOKING_REQUEST_STATUSES[request.status].tone}>
                      {BOOKING_REQUEST_STATUSES[request.status].label}
                    </Badge>
                    {request.status !== 'cancelled' && (
                      <Button
                        variant="secondary"
                        className="px-5 py-2.5"
                        disabled={actionBusy}
                        onClick={() => openCancelConfirmation(request)}
                      >
                        إلغاء
                      </Button>
                    )}
                  </span>
                )}
              </ListRow>
            ))}
        </CardSection>

        <CardSection title="إعلانات تنتظر الموافقة">
          {pendingAnnouncementsResource.loading && (
            <LoadingState label="جارٍ تحميل الإعلانات..." />
          )}
          {pendingAnnouncementsResource.error && (
            <ErrorState
              message={pendingAnnouncementsResource.error}
              onRetry={pendingAnnouncementsResource.retry}
            />
          )}
          {!pendingAnnouncementsResource.loading &&
            !pendingAnnouncementsResource.error &&
            pendingAnnouncements.length === 0 && (
              <EmptyState message="لا توجد إعلانات بانتظار الموافقة" />
            )}

          {!pendingAnnouncementsResource.loading &&
            !pendingAnnouncementsResource.error &&
            pendingAnnouncements.length > 0 &&
            pendingAnnouncements.map((announcement) => (
              <ListRow key={announcement.id} to={`/admin/announcements?id=${announcement.id}`}>
                <span className="text-base text-content">{announcement.title}</span>
                <Badge tone={ANNOUNCEMENT_TYPES[announcement.kind].tone}>
                  {ANNOUNCEMENT_TYPES[announcement.kind].label}
                </Badge>
              </ListRow>
            ))}
        </CardSection>
      </div>

      <CardSection title="نشر إعلان رسمي" className="mt-6 pb-8 pt-6">
        <p className="text-sm text-content-muted">
          استخدم صفحة إنشاء الإعلانات الرسمية لإضافة إعلان جديد.
        </p>
        <a
          href="/admin/announcements/new"
          className="mt-3 inline-block text-primary underline"
        >
          الانتقال إلى إنشاء إعلان رسمي
        </a>
      </CardSection>

      <ConfirmModal
        open={pendingApproveId !== null}
        title="تأكيد قبول الحجز"
        message="هل أنت متأكد من قبول هذا الحجز؟"
        confirmLabel="تأكيد القبول"
        cancelLabel="تراجع"
        submitting={actionBusy}
        error={approveError}
        onConfirm={confirmApprove}
        onCancel={closeApproveConfirmation}
      />

      <RejectionModal
        key={rejectingId ?? 'closed'}
        open={rejectingId !== null}
        submitting={rejecting}
        error={rejectError}
        onConfirm={confirmReject}
        onCancel={() => {
          setRejectingId(null);
          setRejectError('');
        }}
      />

      <Modal
        open={Boolean(pendingCancel)}
        title="تأكيد إلغاء الحجز"
        onClose={closeCancelConfirmation}
        submitting={cancelling}
      >
        {pendingCancel && (
          <>
            <p className="text-base leading-7 text-content">
              هل أنت متأكد من إلغاء حجز {pendingCancel.userName} في {pendingCancel.roomName} بتاريخ{' '}
              {pendingCancel.date} من {pendingCancel.startTime} إلى {pendingCancel.endTime}؟
            </p>
            <p className="mt-3 text-sm leading-6 text-content-muted">
              سيتم إلغاء الحجز مع الاحتفاظ بسجله في النظام، وستتغير حالته إلى «ملغي».
            </p>

            {actionError && <Alert className="mt-4">{actionError}</Alert>}

            <div className="mt-5 flex items-center gap-3">
              <Button variant="primary" onClick={confirmCancel} disabled={cancelling}>
                {cancelling ? 'جارٍ الإلغاء...' : 'تأكيد الإلغاء'}
              </Button>
              <Button variant="secondary" onClick={closeCancelConfirmation} disabled={cancelling}>
                تراجع
              </Button>
            </div>
          </>
        )}
      </Modal>
    </>
  );
}
