import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import Card, { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import LinkButton from '../../components/ui/LinkButton';
import ListRow from '../../components/ui/ListRow';
import PageHeader from '../../components/ui/PageHeader';
import FilterPills from '../../components/ui/FilterPills';
import SearchInput from '../../components/ui/SearchInput';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import {
  ANNOUNCEMENT_FILTERS,
  ANNOUNCEMENT_FILTER_TO_KINDS,
  ANNOUNCEMENT_TYPES,
  ANNOUNCEMENT_REVIEW_STATUSES,
} from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchPublishedAnnouncements, fetchMyAnnouncements } from '../../services/announcements';

export default function StudentAnnouncements() {
  const navigate = useNavigate();
  const location = useLocation();
  const toast = useToast();
  const [filter, setFilter] = useState('الكل');
  const [searchInput, setSearchInput] = useState('');
  const [flashMessage] = useState(() => location.state?.flashMessage || '');
  const flashedRef = useRef(false);

  useEffect(() => {
    if (!location.state?.flashMessage) return;
    navigate(location.pathname + location.search, { replace: true, state: null });
  }, [location.state, location.pathname, location.search, navigate]);

  useEffect(() => {
    if (!flashMessage || flashedRef.current) return;
    flashedRef.current = true;
    toast.success(flashMessage);
  }, [flashMessage, toast]);

  const publishedResource = useApiResource(({ signal }) =>
    fetchPublishedAnnouncements({ signal })
  );
  const mineResource = useApiResource(({ signal }) => fetchMyAnnouncements({ signal }));

  const loading = publishedResource.loading || mineResource.loading;
  const error = publishedResource.error || mineResource.error;

  function retryBoth() {
    publishedResource.retry();
    mineResource.retry();
  }

  const published = publishedResource.data || [];
  const mine = mineResource.data || [];

  const search = searchInput.trim().toLowerCase();
  const allowedKinds = ANNOUNCEMENT_FILTER_TO_KINDS[filter];
  const visible = published
    .filter((announcement) => (allowedKinds ? allowedKinds.includes(announcement.kind) : true))
    .filter((announcement) => {
      if (!search) return true;
      return (
        announcement.title.toLowerCase().includes(search) ||
        announcement.body.toLowerCase().includes(search)
      );
    });

  return (
    <>
      <PageHeader
        title="لوحة الإعلانات"
        subtitle="فعاليات وقرارات ومفقودات"
        action={
          <LinkButton to="/student/announcements/new" variant="primary">
            إضافة إعلان
          </LinkButton>
        }
      />

      <FilterPills
        options={ANNOUNCEMENT_FILTERS}
        value={filter}
        onChange={setFilter}
        className="mb-6"
      />

      <SearchInput
        value={searchInput}
        onChange={setSearchInput}
        placeholder="ابحث في الإعلانات..."
        className="mb-6 max-w-xl"
      />

      {loading && <LoadingState label="جارٍ تحميل الإعلانات..." />}
      {error && <ErrorState message={error} onRetry={retryBoth} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            {visible.length === 0 ? (
              <div className="xl:col-span-2">
                <Card className="p-6">
                  <EmptyState message="لا توجد إعلانات مطابقة" />
                </Card>
              </div>
            ) : (
              visible.map((announcement) => (
                <Card key={announcement.id} className="p-6">
                  <Link
                    to={`/student/announcements/${announcement.id}`}
                    className="block border-b border-line-soft pb-3 text-lg font-bold text-content hover:text-primary"
                  >
                    {announcement.title}
                  </Link>
                  <div className="flex flex-wrap items-center justify-between gap-4 pt-4">
                    <p className="text-sm leading-6 text-content-muted">{announcement.body}</p>
                    <Badge tone={ANNOUNCEMENT_TYPES[announcement.kind].tone}>
                      {ANNOUNCEMENT_TYPES[announcement.kind].label}
                    </Badge>
                  </div>
                </Card>
              ))
            )}
          </div>

          <CardSection title="إعلاناتي" className="mt-6 pb-8 pt-6">
            {mine.length === 0 ? (
              <EmptyState message="لم تقم بنشر أي إعلان بعد" />
            ) : (
              mine.map((announcement) => {
                const reviewStatus = ANNOUNCEMENT_REVIEW_STATUSES[announcement.status];

                return (
                  <ListRow key={announcement.id}>
                    <span className="min-w-0">
                      <Link
                        to={`/student/announcements/${announcement.id}`}
                        className="block text-base text-content hover:text-primary"
                      >
                        {announcement.title}
                      </Link>
                      {announcement.status === 'rejected' && announcement.rejectReason && (
                        <span className="mt-1 block text-sm text-content-muted">
                          سبب الرفض: {announcement.rejectReason}
                        </span>
                      )}
                    </span>
                    <Badge tone={reviewStatus.tone}>{reviewStatus.label}</Badge>
                  </ListRow>
                );
              })
            )}
          </CardSection>
        </>
      )}
    </>
  );
}
