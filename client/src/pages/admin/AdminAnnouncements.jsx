import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import Button from '../../components/ui/Button';
import LinkButton from '../../components/ui/LinkButton';
import PageHeader from '../../components/ui/PageHeader';
import FilterPills from '../../components/ui/FilterPills';
import SearchInput from '../../components/ui/SearchInput';
import ConfirmModal from '../../components/ui/ConfirmModal';
import RejectionModal from '../../components/ui/RejectionModal';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import {
  ANNOUNCEMENT_TYPES,
  ANNOUNCEMENT_REVIEW_FILTERS,
  ANNOUNCEMENT_REVIEW_FILTER_TO_API,
  ANNOUNCEMENT_REVIEW_STATUSES,
} from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import useDebouncedValue from '../../hooks/useDebouncedValue';
import {
  fetchReviewAnnouncements,
  approveAnnouncement,
  rejectAnnouncement,
} from '../../services/announcements';
import { getApiErrorMessage } from '../../utils/apiError';

export default function AdminAnnouncements() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [filter, setFilter] = useState('الكل');
  const [searchInput, setSearchInput] = useState('');
  const search = useDebouncedValue(searchInput).trim();
  const [searchParams] = useSearchParams();

  const highlightParam = searchParams.get('id');
  const highlightId = highlightParam && /^\d+$/.test(highlightParam) ? Number(highlightParam) : null;

  const { loading, error, data, retry } = useApiResource(({ signal }) =>
    fetchReviewAnnouncements({
      status: ANNOUNCEMENT_REVIEW_FILTER_TO_API[filter],
      search,
      signal,
    })
  );

  const [flashMessage] = useState(() => location.state?.flashMessage || '');
  const [actionBusy, setActionBusy] = useState(false);
  const [pendingApproveId, setPendingApproveId] = useState(null);
  const [approveError, setApproveError] = useState('');
  const [rejectingId, setRejectingId] = useState(null);
  const [rejecting, setRejecting] = useState(false);
  const [rejectError, setRejectError] = useState('');
  const flashedRef = useRef(false);

  const reviews = data || [];
  const isSearching = search.length > 0;

  const firstSearch = useRef(true);
  useEffect(() => {
    if (firstSearch.current) {
      firstSearch.current = false;
      return;
    }
    retry();
  }, [search, retry]);

  useEffect(() => {
    if (!highlightId || !data) return undefined;
    const element = document.querySelector(`[data-announcement-id="${highlightId}"]`);
    element?.scrollIntoView?.({ block: 'center' });
    return undefined;
  }, [highlightId, data]);

  useEffect(() => {
    if (!location.state?.flashMessage) return;
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!flashMessage || flashedRef.current) return;
    flashedRef.current = true;
    toast.success(flashMessage);
  }, [flashMessage, toast]);

  function changeFilter(option) {
    if (option === filter) return;
    setFilter(option);
    retry();
  }

  function openApproveConfirmation(id) {
    if (actionBusy) return;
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
      await approveAnnouncement(pendingApproveId);
      setPendingApproveId(null);
      toast.success('تم نشر الإعلان.');
      retry();
    } catch (caughtError) {
      setApproveError(getApiErrorMessage(caughtError));
    } finally {
      setActionBusy(false);
    }
  }

  async function confirmReject(reason) {
    if (rejecting) return;

    setRejecting(true);
    setRejectError('');

    try {
      await rejectAnnouncement(rejectingId, reason);
      toast.success('تم رفض الإعلان وتسجيل السبب.');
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
      <PageHeader
        title="مراجعة الإعلانات"
        subtitle="إعلانات الطلاب بانتظار الموافقة"
        action={
          <LinkButton to="/admin/announcements/new" variant="primary">
            إعلان رسمي جديد
          </LinkButton>
        }
      />

      <FilterPills
        options={ANNOUNCEMENT_REVIEW_FILTERS}
        value={filter}
        onChange={changeFilter}
        className="mb-6"
      />

      <SearchInput
        value={searchInput}
        onChange={setSearchInput}
        placeholder="ابحث في عنوان الإعلان أو نصه..."
        className="mb-6 max-w-xl"
      />

      <CardSection className="pb-8 pt-6">
        {loading && <LoadingState label="جارٍ تحميل الإعلانات..." />}
        {error && <ErrorState message={error} onRetry={retry} />}
        {!loading && !error && reviews.length === 0 && (
          <EmptyState
            message={isSearching ? 'لا توجد نتائج مطابقة لبحثك' : 'لا توجد إعلانات مطابقة'}
          />
        )}

        {!loading &&
          !error &&
          reviews.length > 0 &&
          reviews.map((review) => {
            const type = ANNOUNCEMENT_TYPES[review.kind];
            const status = ANNOUNCEMENT_REVIEW_STATUSES[review.status] || { tone: 'neutral', label: review.status };

            return (
              <ListRow
                key={review.id}
                data-announcement-id={review.id}
                className={review.id === highlightId ? 'ring-1 ring-primary' : ''}
              >
                <span className="flex min-w-0 flex-wrap items-center gap-3">
                  <Link
                    to={`/admin/announcements?id=${review.id}`}
                    className="text-base text-content transition-colors hover:text-primary"
                  >
                    {review.title}
                  </Link>
                  <Badge tone={type.tone}>{type.label}</Badge>
                </span>

                {review.status === 'pending' ? (
                  <span className="flex shrink-0 items-center gap-3">
                    <Button
                      variant="primary"
                      className="px-5 py-2.5"
                      disabled={actionBusy}
                      onClick={() => openApproveConfirmation(review.id)}
                    >
                      قبول
                    </Button>
                    <Button
                      variant="secondary"
                      className="px-5 py-2.5"
                      disabled={actionBusy}
                      onClick={() => {
                        setRejectingId(review.id);
                        setRejectError('');
                      }}
                    >
                      رفض
                    </Button>
                  </span>
                ) : (
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <Badge tone={status.tone}>{status.label}</Badge>
                    {review.status === 'rejected' && review.rejectReason && (
                      <span className="text-xs text-content-muted">
                        السبب: {review.rejectReason}
                      </span>
                    )}
                  </span>
                )}
              </ListRow>
            );
          })}
      </CardSection>

      <ConfirmModal
        open={pendingApproveId !== null}
        title="تأكيد نشر الإعلان"
        message="هل أنت متأكد من الموافقة على هذا الإعلان ونشره؟"
        confirmLabel="نشر الإعلان"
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
    </>
  );
}
