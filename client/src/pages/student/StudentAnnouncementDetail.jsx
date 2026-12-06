// ===== FILE: client/src/pages/student/StudentAnnouncementDetail.jsx =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

import { Link, useParams } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import { LoadingState, ErrorState } from '../../components/ui/FeedbackStates';
import { ANNOUNCEMENT_TYPES, ANNOUNCEMENT_REVIEW_STATUSES } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchAnnouncement } from '../../services/announcements';
import { formatDateOnly } from '../../utils/arabic';

export default function StudentAnnouncementDetail() {
  const { id } = useParams();

  return <StudentAnnouncementDetailBody key={id} announcementId={Number(id)} />;
}

function StudentAnnouncementDetailBody({ announcementId }) {
  const { loading, error, data: announcement, retry } = useApiResource(({ signal }) =>
    fetchAnnouncement(announcementId, { signal })
  );

  const backLink = (
    <Link
      to="/student/announcements"
      className="mb-6 inline-block text-sm font-bold text-primary hover:text-primary-hover"
    >
      العودة إلى الإعلانات
    </Link>
  );

  if (loading) {
    return (
      <>
        <PageHeader title="تفاصيل الإعلان" subtitle="جارٍ التحميل..." />
        <LoadingState label="جارٍ تحميل تفاصيل الإعلان..." />
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader title="تفاصيل الإعلان" subtitle="تعذر التحميل" />
        <ErrorState message={error} onRetry={retry} />
        {backLink}
      </>
    );
  }

  if (!announcement) {
    return (
      <>
        <PageHeader title="تفاصيل الإعلان" subtitle="الإعلان غير موجود" />
        <Alert tone="warning">لم يتم العثور على الإعلان المطلوب.</Alert>
        {backLink}
      </>
    );
  }

  const type = ANNOUNCEMENT_TYPES[announcement.kind] || {
    label: announcement.kind,
    tone: 'info',
  };
  const reviewStatus = ANNOUNCEMENT_REVIEW_STATUSES[announcement.status];

  return (
    <>
      <PageHeader title="تفاصيل الإعلان" subtitle={announcement.title} />
      {backLink}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CardSection title={announcement.title}>
            <p className="whitespace-pre-line py-2 text-right text-base leading-7 text-content">
              {announcement.body}
            </p>
          </CardSection>
        </div>

        <CardSection title="بيانات الإعلان">
          <div className="space-y-3 py-2 text-right text-base leading-7 text-content">
            <div className="flex items-center justify-between gap-4">
              <span>النوع</span>
              <Badge tone={type.tone}>{type.label}</Badge>
            </div>
            {reviewStatus && (
              <div className="flex items-center justify-between gap-4">
                <span>الحالة</span>
                <Badge tone={reviewStatus.tone}>{reviewStatus.label}</Badge>
              </div>
            )}
            <p>الناشر: {announcement.userName}</p>
            <p>تاريخ النشر: {formatDateOnly(announcement.createdAt)}</p>
            {announcement.contact && <p>للتواصل: {announcement.contact}</p>}
          </div>
        </CardSection>
      </div>

      {announcement.status === 'rejected' && announcement.rejectReason && (
        <CardSection title="سبب الرفض" className="mt-5 pb-6 pt-6">
          <p className="py-2 text-right text-base leading-7 text-content">
            {announcement.rejectReason}
          </p>
        </CardSection>
      )}
    </>
  );
}
