// ===== FILE: client/src/pages/student/CreateReport.jsx =====
// استبدلي محتوى الملف ده بالكامل بالمحتوى اللي تحت السطر ده

import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CardSection } from '../../components/ui/Card';
import FilterPills from '../../components/ui/FilterPills';
import LinkButton from '../../components/ui/LinkButton';
import Button from '../../components/ui/Button';
import PageHeader from '../../components/ui/PageHeader';
import Alert from '../../components/ui/Alert';
import { useToast } from '../../components/ui/toast-context';
import { TextArea, TextInput } from '../../components/ui/FormFields';
import { FAULT_TYPES, FAULT_TYPE_TO_API } from '../../constants/statuses';
import { hasErrors, validateReportForm, validateImageFile } from '../../utils/validation';
import { getApiErrorMessage } from '../../utils/apiError';
import { createReport } from '../../services/reports';

const INITIAL_VALUES = { location: '', description: '', otherText: '' };
const OTHER_TYPE_LABEL = 'أخرى';
const OTHER_TYPE_API = 'other';

export default function CreateReport() {
  const navigate = useNavigate();
  const toast = useToast();
  const [faultType, setFaultType] = useState('تكييف');
  const [values, setValues] = useState(INITIAL_VALUES);
  const [image, setImage] = useState(null);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!image) return undefined;
    const previewUrl = image.preview;
    return () => URL.revokeObjectURL(previewUrl);
  }, [image]);

  useEffect(() => {
    if (!submitted) return undefined;
    const timer = setTimeout(() => navigate('/student/reports'), 1200);
    return () => clearTimeout(timer);
  }, [submitted, navigate]);

  useEffect(() => {
    if (!submitted) return;
    toast.success('تم إرسال البلاغ بنجاح وسيتم مراجعته قريباً');
  }, [submitted, toast]);

  function handleTextChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
    setSubmitted(false);
    setSubmitError('');
  }

  function handleFaultTypeChange(nextType) {
    setFaultType(nextType);
    if (nextType !== OTHER_TYPE_LABEL) {
      setValues((current) => ({ ...current, otherText: '' }));
      setErrors((current) => ({ ...current, otherText: undefined }));
    }
    setSubmitted(false);
    setSubmitError('');
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0];
    event.target.value = '';
    setSubmitted(false);
    setSubmitError('');

    if (!file) {
      setImage(null);
      setErrors((current) => ({ ...current, image: undefined }));
      return;
    }

    const imageError = validateImageFile(file);
    if (imageError) {
      setImage(null);
      setErrors((current) => ({ ...current, image: imageError }));
      return;
    }

    setErrors((current) => ({ ...current, image: undefined }));
    setImage({ file, preview: URL.createObjectURL(file) });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting || submitted) return;

    const apiType = FAULT_TYPE_TO_API[faultType];
    const nextErrors = validateReportForm({
      ...values,
      image: image?.file,
      type: apiType,
    });
    setErrors(nextErrors);
    setSubmitError('');

    if (hasErrors(nextErrors)) return;

    const formData = new FormData();
    formData.append('type', apiType);
    formData.append('location', values.location.trim());
    formData.append('description', values.description.trim());
    if (apiType === OTHER_TYPE_API) {
      formData.append('otherText', values.otherText.trim());
    }
    if (image?.file) {
      formData.append('image', image.file);
    }

    setSubmitting(true);

    try {
      await createReport(formData);
      setValues(INITIAL_VALUES);
      setImage(null);
      setFaultType('تكييف');
      setSubmitted(true);
    } catch (caughtError) {
      setSubmitError(getApiErrorMessage(caughtError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <PageHeader title="إنشاء بلاغ عطل" subtitle="سجل المشكلة وسنتابعها معك" />

      <Link
        to="/student/reports"
        className="mb-6 inline-block text-sm font-bold text-primary hover:text-primary-hover"
      >
        العودة إلى بلاغاتي
      </Link>

      <form onSubmit={handleSubmit} noValidate>
        <Alert className="mb-5">{submitError}</Alert>

        <CardSection title="نوع العطل">
          <FilterPills options={FAULT_TYPES} value={faultType} onChange={handleFaultTypeChange} />

          {faultType === OTHER_TYPE_LABEL && (
            <div className="mt-4">
              <TextInput
                name="otherText"
                label="نص العطل الآخر"
                placeholder="مثال: سخان مياه"
                value={values.otherText}
                onChange={handleTextChange}
                error={errors.otherText}
              />
            </div>
          )}
        </CardSection>

        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2">
          <CardSection title="المكان" className="h-full">
            <TextInput
              name="location"
              placeholder="المبنى A - قاعة 3"
              value={values.location}
              onChange={handleTextChange}
              error={errors.location}
            />
          </CardSection>

          <CardSection title="صورة العطل (اختياري)" className="h-full">
            <label className="block cursor-pointer rounded-control border border-dashed border-line bg-surface px-4 py-3 text-center text-sm text-content-muted transition-colors hover:border-primary hover:text-primary">
              {image ? 'تغيير الصورة' : 'اضغط لرفع صورة'}
              <input
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={handleImageChange}
              />
            </label>

            {errors.image && (
              <span className="mt-2 block text-sm font-semibold text-danger-text">
                {errors.image}
              </span>
            )}

            {image && (
              <div className="mt-3">
                <img
                  src={image.preview}
                  alt="معاينة صورة العطل"
                  className="h-32 w-full rounded-control border border-line object-contain"
                />
                <div className="mt-2 flex items-center justify-between gap-3">
                  <span className="truncate text-xs text-content-muted">{image.file.name}</span>
                  <button
                    type="button"
                    onClick={() => setImage(null)}
                    className="shrink-0 text-xs font-bold text-danger-text hover:underline"
                  >
                    إزالة الصورة
                  </button>
                </div>
              </div>
            )}
          </CardSection>
        </div>

        <CardSection className="mt-6 pb-8 pt-6">
          <TextArea
            label="وصف المشكلة"
            placeholder="اشرح المشكلة بالتفصيل"
            value={values.description}
            onChange={handleTextChange}
            name="description"
            rows={6}
            error={errors.description}
          />
        </CardSection>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Button type="submit" variant="primary" disabled={submitting || submitted}>
            {submitting ? 'جارٍ إرسال البلاغ...' : 'إرسال البلاغ'}
          </Button>
          <LinkButton to="/student" variant="secondary">
            إلغاء
          </LinkButton>
        </div>
      </form>
    </>
  );
}
