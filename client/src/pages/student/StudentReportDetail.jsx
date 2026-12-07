import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import { useToast } from '../../components/ui/toast-context';
import { LoadingState, ErrorState } from '../../components/ui/FeedbackStates';
import { TextArea } from '../../components/ui/FormFields';
import { REPORT_STATUSES, API_TO_FAULT_TYPE } from '../../constants/statuses';
import useApiResource from '../../hooks/useApiResource';
import {
  fetchReport,
  fetchReportComments,
  addReportComment,
  submitReportRating,
  reportImageUrl,
} from '../../services/reports';
import { getApiErrorMessage } from '../../utils/apiError';
import { formatDateOnly } from '../../utils/arabic';

export default function StudentReportDetail() {
  const { id } = useParams();

  return <StudentReportDetailBody key={id} reportId={Number(id)} />;
}

function StudentReportDetailBody({ reportId }) {
  const toast = useToast();

  const [ratingStars, setRatingStars] = useState(0);
  const [ratingComment, setRatingComment] = useState('');
  const [ratingError, setRatingError] = useState('');
  const [ratingSubmitting, setRatingSubmitting] = useState(false);

  const [comment, setComment] = useState('');
  const [commentError, setCommentError] = useState('');
  const [commentSubmitting, setCommentSubmitting] = useState(false);

  const { loading, error, data: report, retry, setData } = useApiResource(({ signal }) =>
    fetchReport(reportId, { signal })
  );

  const commentsResource = useApiResource(({ signal }) =>
    fetchReportComments(reportId, { signal })
  );
  const comments = commentsResource.data || [];

  async function handleRatingSubmit() {
    if (ratingSubmitting) return;

    if (!ratingStars) {
      setRatingError('الرجاء اختيار عدد النجوم أولاً');
      return;
    }

    setRatingSubmitting(true);
    setRatingError('');

    try {
      const rating = await submitReportRating(reportId, {
        stars: ratingStars,
        comment: ratingComment.trim() || undefined,
      });

      setData((current) => (current ? { ...current, rating } : current));
      toast.success('تم إرسال تقييمك، شكراً لك');
    } catch (caughtError) {
      setRatingError(getApiErrorMessage(caughtError));
    } finally {
      setRatingSubmitting(false);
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
      toast.success('تم إرسال تعليقك بنجاح');
    } catch (caughtError) {
      setCommentError(getApiErrorMessage(caughtError));
    } finally {
      setCommentSubmitting(false);
    }
  }

  const backLink = (
    <Link
      to="/student/reports"
      className="mb-6 inline-block text-sm font-bold text-primary hover:text-primary-hover"
    >
      العودة إلى بلاغاتي
    </Link>
  );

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
        {backLink}
      </>
    );
  }

  if (!report) {
    return (
      <>
        <PageHeader title="تفاصيل البلاغ" subtitle="البلاغ غير موجود" />
        <Alert tone="warning">لم يتم العثور على البلاغ المطلوب.</Alert>
        {backLink}
      </>
    );
  }

  const statusInfo = REPORT_STATUSES[report.status] || {
    label: report.status,
    tone: 'info',
  };
  const typeLabel = API_TO_FAULT_TYPE[report.type] || report.type;
  const summary = `${typeLabel} - ${report.location}`;
  const imageSrc = reportImageUrl(report.imageUrl);
  const canRate = report.status === 'done' && !report.rating;

  return (
    <>
      <PageHeader title="تفاصيل البلاغ" subtitle={summary} />
      {backLink}

      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        <div className="xl:col-span-2">
          <CardSection title="وصف المشكلة">
            <p className="whitespace-pre-line py-2 text-right text-base leading-7 text-content">
              {report.description}
            </p>
          </CardSection>

          <CardSection title="صورة العطل" className="mt-5 pb-8 pt-6">
            {imageSrc ? (
              <img
                src={imageSrc}
                alt="صورة العطل"
                className="mx-auto h-64 w-full rounded-control border border-line object-contain"
              />
            ) : (
              <p className="py-2 text-right text-base leading-7 text-content-muted">
                لم تُرفق صورة مع هذا البلاغ.
              </p>
            )}
          </CardSection>
        </div>

        <CardSection title="بيانات البلاغ">
          <div className="space-y-3 py-2 text-right text-base leading-7 text-content">
            <div className="flex items-center justify-between gap-4">
              <span>الحالة</span>
              <Badge tone={statusInfo.tone}>{statusInfo.label}</Badge>
            </div>
            <p>النوع: {typeLabel}</p>
            {report.otherText && <p>نص العطل الآخر: {report.otherText}</p>}
            <p>المكان: {report.location}</p>
            <p>تاريخ الإرسال: {formatDateOnly(report.createdAt)}</p>
          </div>
        </CardSection>
      </div>

      {report.status === 'rejected' && report.rejectReason && (
        <CardSection title="سبب الرفض" className="mt-5 pb-6 pt-6">
          <p className="py-2 text-right text-base leading-7 text-content">
            {report.rejectReason}
          </p>
        </CardSection>
      )}

      <CardSection title="ردود الإدارة" className="mt-5 pb-8 pt-6">
        {commentsResource.error && (
          <div className="mb-4">
            <ErrorState message={commentsResource.error} onRetry={commentsResource.retry} />
          </div>
        )}

        {comments.length > 0 ? (
          <ul className="space-y-3">
            {comments.map((item) => (
              <li
                key={item.id}
                className="rounded-control border border-line-soft bg-bg px-4 py-3 text-right text-sm leading-6 text-content"
              >
                {item.text}
                <span className="mt-1 block text-xs text-content-muted">
                  {item.isAdmin ? 'الإدارة' : item.userName} — {formatDateOnly(item.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="py-2 text-right text-base leading-7 text-content-muted">
            لا توجد ردود من الإدارة على هذا البلاغ حتى الآن.
          </p>
        )}

        <TextArea
          aria-label="تعليقك على البلاغ"
          placeholder="اكتب تعليقك على البلاغ"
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

      {report.rating && (
        <CardSection title="تقييمك" className="mt-5 pb-6 pt-6">
          <div className="space-y-2 py-2 text-right text-base leading-7 text-content">
            <p>عدد النجوم: {report.rating.stars} / 5</p>
            {report.rating.comment && <p>ملاحظتك: {report.rating.comment}</p>}
          </div>
        </CardSection>
      )}

      {canRate && (
        <CardSection title="قيّم معالجة البلاغ" className="mt-5 pb-8 pt-6">
          <div className="flex flex-row-reverse items-center justify-end gap-2 py-2">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => {
                  setRatingStars(star);
                  setRatingError('');
                }}
                aria-label={`${star} من 5`}
                className={
                  star <= ratingStars
                    ? 'text-3xl leading-none text-primary'
                    : 'text-3xl leading-none text-content-muted'
                }
              >
                ★
              </button>
            ))}
          </div>

          <TextArea
            aria-label="ملاحظة على التقييم"
            placeholder="ملاحظة اختيارية على المعالجة"
            rows={3}
            value={ratingComment}
            onChange={(event) => {
              setRatingComment(event.target.value);
              setRatingError('');
            }}
            error={ratingError}
          />

          <div className="mt-4 flex">
            <Button variant="primary" onClick={handleRatingSubmit} disabled={ratingSubmitting}>
              {ratingSubmitting ? 'جارٍ الإرسال...' : 'إرسال التقييم'}
            </Button>
          </div>
        </CardSection>
      )}
    </>
  );
}
