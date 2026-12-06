import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import LinkButton from '../../components/ui/LinkButton';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import FilterPills from '../../components/ui/FilterPills';
import { TextInput, TextArea } from '../../components/ui/FormFields';
import {
  OFFICIAL_ANNOUNCEMENT_TYPES,
  OFFICIAL_ANNOUNCEMENT_TYPE_TO_API,
} from '../../constants/statuses';
import { createOfficialAnnouncement } from '../../services/announcements';
import { getApiErrorMessage } from '../../utils/apiError';

const INITIAL_VALUES = { title: '', body: '' };

export default function CreateOfficialAnnouncement() {
  const navigate = useNavigate();
  const [values, setValues] = useState(INITIAL_VALUES);
  const [type, setType] = useState(OFFICIAL_ANNOUNCEMENT_TYPES[0]);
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
    if (!values.body.trim()) {
      nextErrors.body = 'الرجاء إدخال نص الإعلان';
    } else if (values.body.trim().length < 5) {
      nextErrors.body = 'الرجاء إدخال نص الإعلان (5 أحرف على الأقل)';
    }

    setErrors(nextErrors);
    setSubmitError('');
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);

    try {
      await createOfficialAnnouncement({
        kind: OFFICIAL_ANNOUNCEMENT_TYPE_TO_API[type],
        title: values.title.trim(),
        body: values.body.trim(),
      });
      setValues(INITIAL_VALUES);
      setType(OFFICIAL_ANNOUNCEMENT_TYPES[0]);
      navigate('/admin/announcements', {
        state: { flashMessage: 'تم نشر الإعلان الرسمي بنجاح.' },
      });
    } catch (caughtError) {
      setSubmitError(getApiErrorMessage(caughtError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader title="نشر إعلان رسمي" subtitle="اكتب فقرة أو قرار ليظهر لجميع الطلاب" />

      <form onSubmit={handleSubmit} noValidate>
        {submitError && <Alert className="mb-5">{submitError}</Alert>}

        <CardSection className="pb-8 pt-6">
          <div className="space-y-5">
            <div>
              <span className="mb-3 block text-base font-bold text-content">نوع الإعلان</span>
              <FilterPills
                options={OFFICIAL_ANNOUNCEMENT_TYPES}
                value={type}
                onChange={setType}
              />
            </div>
            <TextInput
              label="عنوان الإعلان"
              name="title"
              placeholder="مثال: تعديل مواعيد الاختبارات"
              value={values.title}
              onChange={handleChange}
              error={errors.title}
            />
            <TextArea
              label="نص الإعلان"
              name="body"
              placeholder="اكتب فقرة أو قرار ليظهر لجميع الطلاب"
              rows={7}
              borderless
              value={values.body}
              onChange={handleChange}
              error={errors.body}
            />
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button type="submit" variant="primary" disabled={submitting}>
              {submitting ? 'جارٍ النشر...' : 'نشر الإعلان'}
            </Button>
            <LinkButton to="/admin/announcements" variant="secondary">
              إلغاء
            </LinkButton>
          </div>
        </CardSection>
      </form>
    </>
  );
}
