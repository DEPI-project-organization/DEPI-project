import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import { TextInput } from '../../components/ui/FormFields';
import { AuthLoadingScreen } from '../../components/auth/ProtectedRoute';
import { validateRegisterForm, hasErrors } from '../../utils/validation';
import { getApiErrorMessage } from '../../utils/apiError';
import { homeForRole } from '../../utils/role';

const INITIAL_VALUES = {
  name: '',
  email: '',
  password: '',
  confirmPassword: '',
};

export default function RegisterPage() {
  const { register, isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();

  const [values, setValues] = useState(INITIAL_VALUES);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (isLoading && isAuthenticated) {
    return <AuthLoadingScreen />;
  }

  if (!isLoading && isAuthenticated) {
    return <Navigate to={homeForRole(user.role)} replace />;
  }

  function handleChange(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (submitting) return;

    const validationErrors = validateRegisterForm(values);
    setErrors(validationErrors);
    setFormError('');

    if (hasErrors(validationErrors)) return;

    setSubmitting(true);

    try {
      await register({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      navigate('/student', { replace: true });
    } catch (error) {
      setFormError(getApiErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div data-theme="student" className="flex min-h-screen items-center justify-center bg-bg px-4 py-10">
      <Card className="w-full max-w-md p-8">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-bold text-content">بوابة خدمات الجامعة</h1>
          <p className="mt-2 text-base text-content-muted">إنشاء حساب طالب جديد</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Alert>{formError}</Alert>

          <TextInput
            label="الاسم الكامل"
            type="text"
            name="name"
            placeholder="الاسم بالكامل"
            autoComplete="name"
            value={values.name}
            onChange={handleChange}
            error={errors.name}
          />

          <TextInput
            label="البريد الإلكتروني"
            type="email"
            name="email"
            placeholder="example@university.edu"
            autoComplete="email"
            dir="ltr"
            value={values.email}
            onChange={handleChange}
            error={errors.email}
          />

          <TextInput
            label="كلمة المرور"
            type="password"
            name="password"
            placeholder="6 أحرف على الأقل"
            autoComplete="new-password"
            value={values.password}
            onChange={handleChange}
            error={errors.password}
          />

          <TextInput
            label="تأكيد كلمة المرور"
            type="password"
            name="confirmPassword"
            placeholder="أعد إدخال كلمة المرور"
            autoComplete="new-password"
            value={values.confirmPassword}
            onChange={handleChange}
            error={errors.confirmPassword}
          />

          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            {submitting ? 'جارٍ إنشاء الحساب...' : 'إنشاء الحساب'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-content-muted">
          لديك حساب بالفعل؟{' '}
          <Link to="/login" className="font-bold text-primary hover:text-primary-hover">
            تسجيل الدخول
          </Link>
        </p>
      </Card>
    </div>
  );
}
