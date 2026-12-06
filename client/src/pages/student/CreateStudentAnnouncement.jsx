import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import FilterPills from '../../components/ui/FilterPills';
import Alert from '../../components/ui/Alert';
import { TextInput, TextArea } from '../../components/ui/FormFields';
import {
  STUDENT_ANNOUNCEMENT_TYPES,
  STUDENT_ANNOUNCEMENT_TYPE_TO_API,
} from '../../constants/statuses';
import { hasErrors } from '../../utils/validation';
import { createStudentAnnouncement } from '../../services/announcements';
import { getApiErrorMessage } from '../../utils/apiError';

const INITIAL_VALUES = { title: '', description: '' };

export default function CreateStudentAnnouncement() {
  const navigate = useNavigate();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [type, setType] = useState(STUDENT_ANNOUNCEMENT_TYPES[0]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const nextErrors = {};
    if (!values.title.trim()) {
      nextErrors.title = 'الرجاء إدخال عنوان الإعلان';
    } else if (values.title.trim().length < 3) {
      nextErrors.title = 'الرجاء إدخال عنوان الإعلان (3 أحرف على الأقل)';
    }
    if (!values.description.trim()) {
      nextErrors.description = 'الرجاء إدخال نص الإعلان';
    } else if (values.description.trim().length < 5) {
      nextErrors.description = 'الرجاء إدخال نص الإعلان (5 أحرف على الأقل)';
    }

    setErrors(nextErrors);
    setSubmitError('');
    if (hasErrors(nextErrors)) return;

    setSubmitting(true);

    try {
      await createStudentAnnouncement({
        kind: STUDENT_ANNOUNCEMENT_TYPE_TO_API[type],
        title: values.title.trim(),
        body: values.description.trim(),
      });
      setValues(INITIAL_VALUES);
      setType(STUDENT_ANNOUNCEMENT_TYPES[0]);
      navigate('/student/announcements', {
        state: { flashMessage: 'تم إرسال الإعلان بنجاح، وسيظهر بعد المراجعة.' },
      });
    } catch (caughtError) {
      setSubmitError(getApiErrorMessage(caughtError));
    } finally {
      setSubmitting(false);
    }
  }

  function handleCancel() {
    setValues(INITIAL_VALUES);
    setErrors({});
    setSubmitError('');
    setType(STUDENT_ANNOUNCEMENT_TYPES[0]);
  }

  return (
    <>
      <PageHeader title="إنشاء إعلان" subtitle="شارك إعلانك مع طلاب الجامعة" />

      <form onSubmit={handleSubmit} noValidate>
        {submitError && <Alert className="mb-5">{submitError}</Alert>}

        <CardSection title="نوع الإعلان">
          <FilterPills
            options={STUDENT_ANNOUNCEMENT_TYPES}
            value={type}
            onChange={setType}
          />
        </CardSection>

        <CardSection className="mt-5 pb-8 pt-6">
          <div className="space-y-5">
            <TextInput
              label="عنوان الإعلان"
              name="title"
              placeholder="مثال: ضائع هاتف في المكتبة"
              value={values.title}
              onChange={handleChange}
              error={errors.title}
            />
            <TextArea
              label="نص الإعلان"
              name="description"
              placeholder="اكتب تفاصيل الإعلان ووسيلة التواصل"
              rows={5}
              value={values.description}
              onChange={handleChange}
              error={errors.description}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'جارٍ الإرسال...' : 'إرسال الإعلان'}
            </Button>
            <Button variant="secondary" onClick={handleCancel} disabled={submitting}>
              إلغاء
            </Button>
          </div>
        </CardSection>
      </form>
    </>
  );
}
