// ===== FILE: client/src/pages/admin/AdminDashboard.jsx =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import StatCard from '../../components/ui/StatCard';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import { API_TO_FAULT_TYPE, REPORT_STATUSES } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchReports, fetchReportStats } from '../../services/reports';
import { fetchBookingStats } from '../../services/bookings';
import { fetchAnnouncementStats } from '../../services/announcements';

const RECENT_REPORTS_LIMIT = 4;

function summaryOf(report) {
  const typeLabel = API_TO_FAULT_TYPE[report.type] || report.type;
  return `${typeLabel} - ${report.location}`;
}

function statValue(resource, selector) {
  if (resource.loading || resource.error || !resource.data) return '—';
  return selector(resource.data);
}

export default function AdminDashboard() {
  const reportsStatsResource = useApiResource(({ signal }) => fetchReportStats({ signal }));
  const pendingBookingsResource = useApiResource(({ signal }) => fetchBookingStats({ signal }));
  const pendingAnnouncementsResource = useApiResource(({ signal }) =>
    fetchAnnouncementStats({ signal })
  );
  const recentReportsResource = useApiResource(({ signal }) =>
    fetchReports({ limit: RECENT_REPORTS_LIMIT, signal })
  );

  const recentReports = recentReportsResource.data?.reports || [];

  const statsError =
    reportsStatsResource.error ||
    pendingBookingsResource.error ||
    pendingAnnouncementsResource.error ||
    recentReportsResource.error;

  function retryStats() {
    if (reportsStatsResource.error) reportsStatsResource.retry();
    if (pendingBookingsResource.error) pendingBookingsResource.retry();
    if (pendingAnnouncementsResource.error) pendingAnnouncementsResource.retry();
    if (recentReportsResource.error) recentReportsResource.retry();
  }

  const stats = [
    {
      value: statValue(reportsStatsResource, (data) => data.total),
      label: 'إجمالي البلاغات',
      tone: 'primary',
    },
    {
      value: statValue(reportsStatsResource, (data) => data.newCount),
      label: 'بلاغات جديدة',
      tone: 'info',
    },
    {
      value: statValue(pendingBookingsResource, (data) => data.pending),
      label: 'طلبات حجز بانتظار المراجعة',
      tone: 'warning',
    },
    {
      value: statValue(pendingAnnouncementsResource, (data) => data.pending),
      label: 'إعلانات تنتظر الموافقة',
      tone: 'danger',
    },
  ];

  return (
    <>
      <div className="hero-panel animate-fade-up mb-7 px-8 py-7">
        <div className="relative">
          <span className="hero-eyebrow">الإدارة</span>
          <h1 className="mt-3 text-3xl font-bold text-content">لوحة التحكم</h1>
          <p className="mt-2 text-base text-content-muted">نظرة سريعة على النشاط</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((stat) => (
          <StatCard key={stat.label} value={stat.value} label={stat.label} tone={stat.tone} />
        ))}
      </div>

      {statsError && (
        <p className="mt-4 text-center text-sm text-content-muted">
          تعذر تحميل بعض الإحصائيات.{' '}
          <button
            type="button"
            onClick={retryStats}
            className="font-bold text-primary transition-colors hover:text-primary-hover"
          >
            إعادة المحاولة
          </button>
        </p>
      )}

      <CardSection title="آخر البلاغات" className="mt-6 pb-8 pt-6">
        {recentReportsResource.loading && <LoadingState label="جارٍ تحميل آخر البلاغات..." />}
        {recentReportsResource.error && (
          <ErrorState message={recentReportsResource.error} onRetry={recentReportsResource.retry} />
        )}

        {!recentReportsResource.loading &&
          !recentReportsResource.error &&
          recentReports.length === 0 && <EmptyState message="لا توجد بلاغات حتى الآن" />}

        {!recentReportsResource.loading &&
          !recentReportsResource.error &&
          recentReports.length > 0 &&
          recentReports.map((report) => (
            <ListRow key={report.id} to={`/admin/reports/${report.id}`}>
              <span className="text-base text-content">
                {report.studentName} - {summaryOf(report)}
              </span>
              <Badge tone={REPORT_STATUSES[report.status].tone}>
                {REPORT_STATUSES[report.status].label}
              </Badge>
            </ListRow>
          ))}
      </CardSection>
    </>
  );
}
