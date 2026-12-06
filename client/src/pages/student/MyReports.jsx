import { useEffect, useState } from 'react';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import ListRow from '../../components/ui/ListRow';
import LinkButton from '../../components/ui/LinkButton';
import PageHeader from '../../components/ui/PageHeader';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import { REPORT_STATUSES, API_TO_FAULT_TYPE } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import { fetchReports, fetchReportComments } from '../../services/reports';

function summaryOf(report) {
  const typeLabel = API_TO_FAULT_TYPE[report.type] || report.type;
  return `${typeLabel} - ${report.location}`;
}

export default function MyReports() {
  const { loading, error, data: reportsPage, retry } = useApiResource(({ signal }) =>
    fetchReports({ signal })
  );

  useEffect(() => {
    function handleWindowFocus() {
      retry();
    }

    window.addEventListener('focus', handleWindowFocus);
    return () => window.removeEventListener('focus', handleWindowFocus);
  }, [retry]);

  const [extras, setExtras] = useState(null);

  const list = reportsPage?.reports || [];
  const selected = list[0] || null;

  useEffect(() => {
    const targetId = selected?.id;
    if (!targetId) return undefined;

    let cancelled = false;

    fetchReportComments(targetId)
      .then((comments) => {
        if (cancelled) return;
        setExtras({ id: targetId, status: 'ready', comments });
      })
      .catch(() => {
        if (cancelled) return;
        setExtras({ id: targetId, status: 'error' });
      });

    return () => {
      cancelled = true;
    };
  }, [selected?.id]);

  const activeExtras = extras && extras.id === selected?.id ? extras : null;

  let adminCommentText = 'جارٍ التحميل...';

  if (activeExtras?.status === 'error') {
    adminCommentText = 'لا يوجد تعليق بعد';
  } else if (activeExtras?.status === 'ready') {
    const adminComment = activeExtras.comments.find(
      (item) => item.isAdmin
    )?.text;
    adminCommentText = adminComment || 'لا يوجد تعليق بعد';
  }

  const ratingText = selected?.rating
    ? `${selected.rating.stars} من 5`
    : 'غير مقيّم بعد';

  return (
    <>
      <PageHeader
        title="بلاغاتي"
        subtitle="تابع حالة كل بلاغ"
        action={
          <LinkButton to="/student/reports/new" variant="primary">
            إضافة بلاغ جديد
          </LinkButton>
        }
      />

      {loading && <LoadingState label="جارٍ تحميل بلاغاتك..." />}
      {error && <ErrorState message={error} onRetry={retry} />}

      {!loading && !error && (
        <>
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
            <CardSection title="كل البلاغات">
              {list.length === 0 ? (
                <EmptyState message="لم تقم بإرسال أي بلاغ بعد" />
              ) : (
                list.map((report) => (
                  <ListRow key={report.id} to={`/student/reports/${report.id}`}>
                    <span className="text-base text-content">{summaryOf(report)}</span>
<Badge tone={(REPORT_STATUSES[report.status] || { tone: 'neutral' }).tone}>
  {(REPORT_STATUSES[report.status] || { label: report.status }).label}
                    </Badge>
                  </ListRow>
                ))
              )}
            </CardSection>

            {selected && (
              <CardSection title={`تفاصيل بلاغ: ${summaryOf(selected)}`}>
                <div className="space-y-3 py-2 text-right text-base leading-7 text-content">
                  <div className="flex items-center justify-between gap-4">
                    <span>الحالة</span>
<Badge tone={(REPORT_STATUSES[selected.status] || { tone: 'neutral' }).tone}>
  {(REPORT_STATUSES[selected.status] || { label: selected.status }).label}
                    </Badge>
                  </div>
                  <p>تعليق المسؤول: {adminCommentText}</p>
                  <p>تقييمك: {ratingText}</p>
                </div>
                <div className="mt-4 flex">
                  <LinkButton to={`/student/reports/${selected.id}`} variant="primary">
                    فتح صفحة التفاصيل
                  </LinkButton>
                </div>
              </CardSection>
            )}
          </div>

          {(() => {
            const rejected = list.find((report) => report.status === 'rejected');
            if (!rejected) return null;

            return (
              <CardSection title="بلاغ مرفوض" className="mt-6 pb-8 pt-6">
                <p className="py-2 text-right text-base leading-7 text-content">
                  {summaryOf(rejected)} — السبب: {rejected.rejectReason}
                </p>
                <div className="mt-4 flex">
                  <LinkButton to={`/student/reports/${rejected.id}`} variant="secondary">
                    عرض التفاصيل
                  </LinkButton>
                </div>
              </CardSection>
            );
          })()}
        </>
      )}
    </>
  );
}
