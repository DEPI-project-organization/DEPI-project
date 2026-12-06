// ===== FILE: client/src/pages/student/StudentDashboard.jsx =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

import { Link } from 'react-router-dom';
import Card, { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import { useAuth } from '../../context/auth-context';
import { ANNOUNCEMENT_TYPES, RESERVATION_STATUSES } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchBookings } from '../../services/bookings';
import { fetchPublishedAnnouncements } from '../../services/announcements';

function ReportIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
      <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
    </svg>
  );
}

function RoomIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <path d="M16 2v4" />
      <path d="M8 2v4" />
      <path d="M3 10h18" />
    </svg>
  );
}

function SearchIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </svg>
  );
}

function CheckIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-6 w-6">
      <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
      <path d="m9 11 3 3L22 4" />
    </svg>
  );
}

const QUICK_ACTIONS = [
  {
    to: '/student/reports/new',
    title: 'إنشاء بلاغ',
    subtitle: 'أبلغ عن مشكلة وأرفق صورة',
    iconBg: 'bg-danger-bg',
    iconColor: 'text-danger-text',
    Icon: ReportIcon,
  },
  {
    to: '/student/booking',
    title: 'حجز قاعة',
    subtitle: 'اختر القاعة والموعد',
    iconBg: 'bg-info-bg',
    iconColor: 'text-info-text',
    Icon: RoomIcon,
  },
  {
    to: '/student/announcements/new',
    title: 'إعلان عن مفقود',
    subtitle: 'فقدت شيئاً؟ أعلن عنه',
    iconBg: 'bg-warning-bg',
    iconColor: 'text-warning-text',
    Icon: SearchIcon,
  },
  {
    to: '/student/announcements/new',
    title: 'وجدت شيئاً',
    subtitle: 'أعلنه لصاحبه',
    iconBg: 'bg-success-bg',
    iconColor: 'text-success-text',
    Icon: CheckIcon,
  },
];

const MAX_BOOKINGS = 5;
const MAX_ANNOUNCEMENTS = 3;

export default function StudentDashboard() {
  const { user } = useAuth();

  const bookingsResource = useApiResource(({ signal }) => fetchBookings({ signal }));
  const announcementsResource = useApiResource(({ signal }) =>
    fetchPublishedAnnouncements({ signal })
  );

  const bookings = bookingsResource.data || [];
  const announcements = announcementsResource.data || [];

  const recentBookings = bookings.slice(0, MAX_BOOKINGS);
  const recentAnnouncements = announcements.slice(0, MAX_ANNOUNCEMENTS);

  return (
    <>
      <div className="hero-panel animate-fade-up mb-7 px-8 py-7">
        <div className="relative">
          <span className="hero-eyebrow">لوحة الطالب</span>
          <h1 className="mt-3 text-3xl font-bold text-content">
            {`أهلاً ${user?.name || ''}`.trim()}
          </h1>
          <p className="mt-2 text-base text-content-muted">ماذا تريد أن تفعل اليوم؟</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.Icon;
          return (
            <Link key={action.title} to={action.to} className="group block">
              <Card className="h-full px-6 py-6">
                <span
                  className={`mb-4 inline-flex h-12 w-12 items-center justify-center rounded-control ${action.iconBg} ${action.iconColor}`}
                >
                  <Icon />
                </span>
                <h3 className="text-lg font-bold text-content transition-colors group-hover:text-primary">
                  {action.title}
                </h3>
                <p className="mt-2 text-sm leading-6 text-content-muted">{action.subtitle}</p>
              </Card>
            </Link>
          );
        })}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CardSection
          title={
            <Link to="/student/bookings" className="transition-colors hover:text-primary">
              حجوزاتي
            </Link>
          }
        >
          {bookingsResource.loading && <LoadingState label="جارٍ تحميل الحجوزات..." />}
          {bookingsResource.error && (
            <ErrorState message={bookingsResource.error} onRetry={bookingsResource.retry} />
          )}

          {!bookingsResource.loading &&
            !bookingsResource.error &&
            recentBookings.length === 0 && <EmptyState message="لا توجد حجوزات بعد" />}

          {!bookingsResource.loading &&
            !bookingsResource.error &&
            recentBookings.length > 0 &&
            recentBookings.map((reservation) => (
              <ListRow key={reservation.id} to="/student/bookings">
                <span className="text-base text-content">
                  {reservation.roomName} - {reservation.date} {reservation.startTime}-
                  {reservation.endTime}
                </span>
                <Badge tone={(RESERVATION_STATUSES[reservation.status] || { tone: 'neutral' }).tone}>
                  {(RESERVATION_STATUSES[reservation.status] || { label: reservation.status }).label}
                </Badge>
              </ListRow>
            ))}
        </CardSection>

        <CardSection title="آخر الإعلانات">
          {announcementsResource.loading && <LoadingState label="جارٍ تحميل الإعلانات..." />}
          {announcementsResource.error && (
            <ErrorState
              message={announcementsResource.error}
              onRetry={announcementsResource.retry}
            />
          )}

          {!announcementsResource.loading &&
            !announcementsResource.error &&
            recentAnnouncements.length === 0 && <EmptyState message="لا توجد إعلانات بعد" />}

          {!announcementsResource.loading &&
            !announcementsResource.error &&
            recentAnnouncements.length > 0 &&
            recentAnnouncements.map((announcement) => (
              <ListRow key={announcement.id}>
                <span className="text-base text-content">{announcement.title}</span>
                <Badge tone={ANNOUNCEMENT_TYPES[announcement.kind].tone}>
                  {ANNOUNCEMENT_TYPES[announcement.kind].label}
                </Badge>
              </ListRow>
            ))}
        </CardSection>
      </div>
    </>
  );
}
