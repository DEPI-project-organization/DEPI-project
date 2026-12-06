import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import RejectionModal from '../../components/ui/RejectionModal';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, ErrorState } from '../../components/ui/FeedbackStates';
import { TextArea } from '../../components/ui/FormFields';
import { REPORT_STATUSES, API_TO_FAULT_TYPE } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import {
  fetchReport,
  fetchReportComments,
  addReportComment,
  updateReportStatus,
  reportImageUrl,
} from '../../services/reports';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatDateOnly } from '../../utils/arabic';

export default function AdminReportDetail() {
  const { id } = useParams();

  return <AdminReportDetailBody key={id} reportId={Number(id)} />;
}

function AdminReportDetailBody({ reportId }) {
  const toast = useToast();
  const [actionError, setActionError] = useState('');
  const [actionBusy, setActionBusy] = useState(false);

  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const [rejectionOpen, setRejectionOpen] = useState(false);
  const [rejectionSubmitting, setRejectionSubmitting] = useState(false);
  const [rejectionError, setRejectionError] = useState('');

  const { loading, error, data: report, retry, setData } = useApiResource(({ signal }) =>
    fetchReport(reportId, { signal })
  );

  const commentsResource = useApiResource(({ signal }) =>
    fetchReportComments(reportId, { signal })
  );
  const comments = commentsResource.data || [];

  async function refreshComments() {
    const freshComments = await fetchReportComments(reportId);
    commentsResource.setData(freshComments);
  }

  async function changeStatus(nextStatus) {
    if (actionBusy) return;

    setActionBusy(true);
    setActionError('');

    try {
      const updated = await updateReportStatus(reportId, { status: nextStatus });
      setData(updated);
      try {
        await refreshComments();
      } catch {
        // ignore comment refresh failure after successful status update
      }
      retry();
      toast.success(`تم تحديث حالة البلاغ إلى «${REPORT_STATUSES[nextStatus].label}»`);
    } catch (caughtError) {
      setActionError(getApiErrorMessage(caughtError));
    } finally {
      setActionBusy(false);
    }
  }

  async function confirmRejection(reason) {
    setRejectionSubmitting(true);
    setRejectionError('');

    try {
      const updated = await updateReportStatus(reportId, {
        status: 'rejected',
        rejectReason: reason,
      });
      setData(updated);
      try {
        await refreshComments();
      } catch {
        // ignore
      }
      setRejectionOpen(false);
      toast.success('تم رفض البلاغ وتسجيل السبب');
    } catch (caughtError) {
      setRejectionError(getApiErrorMessage(caughtError));
    } finally {
      setRejectionSubmitting(false);
    }
  }

  async function handleCommentSubmit() {
    if (commentSubmitting) return;

    if (!comment.trim()) {
      setCommentError('الرجاء إدخال التعليق');
      return;
    }

    setCommentSubmitting(true);

    try {
      const created = await addReportComment(reportId, comment.trim());
      commentsResource.setData((current) => {
        const list = current || [];
        if (list.some((item) => item.id === created.id)) return list;
        return [created, ...list];
      });
      setComment('');
      setCommentError('');
      toast.success('تم إرسال التعليق للطالب');
      setActionError('');
    } catch (caughtError) {
      setCommentError(getApiErrorMessage(caughtError));
    } finally {
      setCommentSubmitting(false);
    }
  }

  if (loading) {
    return (
      <>
        <PageHeader title="تفاصيل البلاغ" subtitle="جارٍ التحميل..." />
        <LoadingState label="جارٍ تحميل تفاصيل البلاغ..." />
      </>
    );
  }

  if (error) {
    return (
      <>
        <PageHeader title="تفاصيل البلاغ" subtitle="تعذر التحميل" />
        <ErrorState message={error} onRetry={retry} />
      </>
    );
  }

  if (!report) {
    return (
      <>
        <PageHeader title="تفاصيل البلاغ" subtitle="البلاغ غير موجود" />
        <Alert tone="warning">لم يتم العثور على البلاغ المطلوب.</Alert>
        <Link
          to="/admin/reports"
          className="mt-6 inline-block text-sm font-bold text-primary hover:text-primary-hover"
        >
          العودة إلى قائمة البلاغات
        </Link>
      </>
    );
  }

  const status = report.status;
  const statusInfo = REPORT_STATUSES[status];
  const typeLabel = API_TO_FAULT_TYPE[report.type] || report.type;
  const summary = `${typeLabel} - ${report.location}`;

  return (
    <>
      <PageHeader title="تفاصيل البلاغ" subtitle={summary} />

      <Link
        to="/admin/reports"
        className="mb-6 inline-block text-sm font-bold text-primary hover:text-primary-hover"
      >
        العودة إلى قائمة البلاغات
      </Link>

      {actionError && <Alert className="mb-5">{actionError}</Alert>}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-2">
        <CardSection title="بيانات البلاغ">
          <div className="space-y-3 py-2 text-right text-base leading-7 text-content">
            <div className="flex items-center justify-between gap-4">
              <span>الحالة الحالية</span>
              <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
            </div>
            <p>الطالب: {report.studentName}</p>
            <p>النوع: {typeLabel}</p>
            {report.otherText && <p>نص العطل الآخر: {report.otherText}</p>}
            <p>المكان: {report.location}</p>
            <p>تاريخ الإرسال: {formatDateOnly(report.createdAt)}</p>
            <p>صورة العطل: {report.imageUrl ? 'مرفقة' : 'بدون صورة'}</p>
            {report.imageUrl && (
              <img
                src={reportImageUrl(report.imageUrl)}
                alt="صورة العطل"
                className="h-40 w-full rounded-control border border-line object-contain"
              />
            )}
          </div>
        </CardSection>

        <CardSection title="تغيير الحالة">
          <div className="flex flex-wrap items-center gap-3 py-2">
            <Button
              variant="primary"
              onClick={() => changeStatus('in_progress')}
              disabled={actionBusy || status === 'in_progress'}
            >
              قيد التنفيذ
            </Button>
            <Button
              variant="primary"
              onClick={() => changeStatus('done')}
              disabled={actionBusy || status === 'done'}
            >
              تمت
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                setRejectionOpen(true);
                setRejectionError('');
              }}
              disabled={actionBusy}
            >
              رفض
            </Button>
          </div>

          <div className="mt-4 border-t border-line-soft pt-4">
            <span className="mb-2 block text-base font-bold text-content">وصف المشكلة</span>
            <p className="text-right text-sm leading-6 text-content-muted">{report.description}</p>
          </div>
        </CardSection>
      </div>

      <CardSection title="سبب الرفض" className="mt-5 pb-8 pt-6">
        {status === 'rejected' && report.rejectReason ? (
          <p className="py-1 text-right text-base leading-7 text-content">{report.rejectReason}</p>
        ) : (
          <p className="py-1 text-right text-base leading-7 text-content-muted">
            يظهر للطالب عند اختيار رفض — الرفض يتطلب سبباً إلزامياً
          </p>
        )}
      </CardSection>

      <CardSection title="تعليق للطالب" className="mt-5 pb-8 pt-6">
        {commentsResource.error && (
          <div className="mb-4">
            <ErrorState message={commentsResource.error} onRetry={commentsResource.retry} />
          </div>
        )}

        {comments.length > 0 && (
          <ul className="mb-4 space-y-3">
            {comments.map((item) => (
              <li
                key={item.id}
                className="rounded-control border border-line-soft bg-bg px-4 py-3 text-right text-sm leading-6 text-content"
              >
                {item.text}
                <span className="mt-1 block text-xs text-content-muted">
                  {formatDateOnly(item.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <TextArea
          aria-label="تعليق للطالب"
          placeholder="اكتب تعليقاً يظهر للطالب"
          rows={4}
          value={comment}
          onChange={(event) => {
            setComment(event.target.value);
            setCommentError('');
          }}
          error={commentError}
        />

        <div className="mt-4 flex">
          <Button variant="primary" onClick={handleCommentSubmit} disabled={commentSubmitting}>
            {commentSubmitting ? 'جارٍ الإرسال...' : 'إرسال التعليق'}
          </Button>
        </div>
      </CardSection>

      <RejectionModal
        key={rejectionOpen ? `reject-${reportId}` : 'closed'}
        open={rejectionOpen}
        submitting={rejectionSubmitting}
        error={rejectionError}
        maxLength={500}
        onConfirm={confirmRejection}
        onCancel={() => {
          setRejectionOpen(false);
          setRejectionError('');
        }}
      />
    </>
  );
}
