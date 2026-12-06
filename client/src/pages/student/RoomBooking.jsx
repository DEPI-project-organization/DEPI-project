import { useEffect, useState } from 'react';
import { CardSection } from '../../components/ui/Card';
import OptionCard from '../../components/ui/OptionCard';
import FilterPills from '../../components/ui/FilterPills';
import LinkButton from '../../components/ui/LinkButton';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import { useToast } from '../../components/ui/toast-context';
import { FieldLabel, TextArea, TextInput } from '../../components/ui/FormFields';
import { LoadingState, EmptyState, ErrorState } from '../../components/ui/FeedbackStates';
import { hasErrors, validateBookingForm, todayISO } from '../../utils/validation';
import { weekdayOf } from '../../utils/arabic';
import { getApiErrorMessage } from '../../utils/apiError';
import { fetchRooms, fetchSlots, createBooking, buildEndOptions } from '../../services/bookings';
import useApiResource from '../../hooks/useApiResource';

function SlotsSection({ roomId, date, startTime, endTime, onStartChange, onEndChange }) {
  const { loading, error, data: slots, retry } = useApiResource(({ signal }) =>
    fetchSlots(roomId, date, { signal })
  );

  if (loading) {
    return <LoadingState label="جارٍ تحميل الأوقات المتاحة..." />;
  }

  if (error) {
    return <ErrorState message={error} onRetry={retry} />;
  }

  if (!slots || slots.filter((slot) => slot.available).length === 0) {
    return <EmptyState message="لا توجد أوقات متاحة في هذا اليوم" />;
  }

  const endOptions = buildEndOptions(slots, startTime);

  return (
    <>
      <FieldLabel>وقت البداية</FieldLabel>
      <FilterPills
        options={slots.map((slot) => slot.slot)}
        disabledOptions={slots.filter((slot) => !slot.available).map((slot) => slot.slot)}
        value={startTime}
        onChange={onStartChange}
      />

      <div className="mt-5">
        <FieldLabel>وقت النهاية</FieldLabel>
        {startTime ? (
          <FilterPills options={endOptions} value={endTime} onChange={onEndChange} />
        ) : (
          <p className="text-sm text-content-muted">اختر وقت البداية لعرض وقت النهاية</p>
        )}
      </div>
    </>
  );
}

export default function RoomBooking() {
  const toast = useToast();
  const [selectedHall, setSelectedHall] = useState(null);
  const [startTime, setStartTime] = useState(null);
  const [endTime, setEndTime] = useState(null);
  const [values, setValues] = useState({ date: '', reason: '' });
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [slotsRefreshKey, setSlotsRefreshKey] = useState(0);

  useEffect(() => {
    if (!submitted) return;
    toast.success('تم إرسال طلب الحجز بنجاح وسيتم مراجعته قريباً.');
  }, [submitted, toast]);

  const { loading, error, data: halls, retry } = useApiResource(({ signal }) =>
    fetchRooms({ signal })
  );

  const hallList = halls || [];

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitted(false);
    setSubmitError('');

    if (name === 'date') {
      setStartTime(null);
      setEndTime(null);
    }
  }

  function handleSelectHall(hallId) {
    setSelectedHall(hallId);
    setStartTime(null);
    setEndTime(null);
    setErrors((current) => ({ ...current, hall: undefined }));
    setSubmitted(false);
    setSubmitError('');
  }

  function handleStartChange(value) {
    setStartTime(value);
    setEndTime(null);
    setErrors((current) => ({ ...current, startTime: undefined, endTime: undefined }));
  }

  function handleEndChange(value) {
    setEndTime(value);
    setErrors((current) => ({ ...current, endTime: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = validateBookingForm({
      roomId: selectedHall,
      date: values.date,
      startTime,
      endTime,
      reason: values.reason,
    });
    setErrors(nextErrors);
    setSubmitted(false);
    setSubmitError('');

    if (hasErrors(nextErrors)) return;

    setSubmitting(true);

    try {
      await createBooking({
        roomId: selectedHall,
        date: values.date,
        startTime,
        endTime,
        reason: values.reason,
      });
      setSubmitted(true);
      setValues((current) => ({ ...current, reason: '' }));
      setStartTime(null);
      setEndTime(null);
      setSlotsRefreshKey((key) => key + 1);
    } catch (caughtError) {
      setSubmitError(getApiErrorMessage(caughtError));
      setStartTime(null);
      setEndTime(null);
      setSlotsRefreshKey((key) => key + 1);
    } finally {
      setSubmitting(false);
    }
  }

  const dayLabel = weekdayOf(values.date);
  const slotsReady = Boolean(selectedHall && values.date);

  return (
    <>
      <PageHeader title="حجز قاعة" subtitle="اختر القاعة والتاريخ والوقت" />

      <form onSubmit={handleSubmit} noValidate>
        {submitError && <Alert className="mb-5">{submitError}</Alert>}

        {loading && <LoadingState label="جارٍ تحميل القاعات..." />}
        {!loading && error && <ErrorState message={error} onRetry={retry} />}

        {!loading && !error && (
          <>
            <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
              {hallList.map((hall) => (
                <OptionCard
                  key={hall.id}
                  title={hall.name}
                  subtitle={`سعة ${hall.capacity} شخصاً${hall.features ? ` - ${hall.features}` : ''}`}
                  selected={selectedHall === hall.id}
                  onClick={() => handleSelectHall(hall.id)}
                />
              ))}
            </div>

            {errors.hall && (
              <span className="mt-2 block text-sm font-semibold text-danger-text">
                {errors.hall}
              </span>
            )}

            <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
              <CardSection title="تاريخ الحجز" className="h-full">
                <TextInput
                  type="date"
                  name="date"
                  min={todayISO()}
                  dir="ltr"
                  value={values.date}
                  onChange={handleChange}
                  error={errors.date}
                />
              </CardSection>

              <CardSection title="سبب الحجز" className="h-full pb-8 pt-6">
                <TextArea
                  aria-label="سبب الحجز"
                  placeholder="اكتب سبب الحجز"
                  name="reason"
                  value={values.reason}
                  onChange={handleChange}
                  rows={3}
                  error={errors.reason}
                />
              </CardSection>
            </div>

            <CardSection
              title={`الأوقات المتاحة${dayLabel ? ` - ${dayLabel}` : ''}`}
              className="mt-6 pb-8 pt-6"
            >
              {slotsReady ? (
                <SlotsSection
                  key={`${selectedHall}-${values.date}-${slotsRefreshKey}`}
                  roomId={selectedHall}
                  date={values.date}
                  startTime={startTime}
                  endTime={endTime}
                  onStartChange={handleStartChange}
                  onEndChange={handleEndChange}
                />
              ) : (
                <p className="text-sm text-content-muted">
                  اختر القاعة والتاريخ لعرض الأوقات المتاحة
                </p>
              )}

              {errors.startTime && (
                <span className="mt-3 block text-sm font-semibold text-danger-text">
                  {errors.startTime}
                </span>
              )}
              {errors.endTime && (
                <span className="mt-3 block text-sm font-semibold text-danger-text">
                  {errors.endTime}
                </span>
              )}
            </CardSection>
          </>
        )}

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={submitting || loading || error}>
            {submitting ? 'جارٍ إرسال الطلب...' : 'إرسال طلب الحجز'}
          </Button>
          <LinkButton to="/student" variant="secondary">
            إلغاء
          </LinkButton>
        </div>
      </form>
    </>
  );
}
