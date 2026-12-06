import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/auth-context';
import Card from '../../components/ui/Card';
import Button from '../../components/ui/Button';
import Alert from '../../components/ui/Alert';
import { TextInput } from '../../components/ui/FormFields';
import { AuthLoadingScreen } from '../../components/auth/ProtectedRoute';
import { validateLoginForm, hasErrors } from '../../utils/validation';
import { getApiErrorMessage } from '../../utils/apiError';
import { homeForRole } from '../../utils/role';

export default function LoginPage() {
  const { login, isAuthenticated, isLoading, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [values, setValues] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const destination = location.state?.from?.pathname;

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

    const validationErrors = validateLoginForm(values);
    setErrors(validationErrors);
    setFormError('');

    if (hasErrors(validationErrors)) return;

    setSubmitting(true);

    try {
      const user = await login(values.email, values.password);
      navigate(destination || homeForRole(user.role), { replace: true });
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
          <p className="mt-2 text-base text-content-muted">تسجيل الدخول إلى حسابك</p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <Alert>{formError}</Alert>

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
            placeholder="••••••••"
            autoComplete="current-password"
            value={values.password}
            onChange={handleChange}
            error={errors.password}
          />

          <Button type="submit" variant="primary" className="w-full" disabled={submitting}>
            {submitting ? 'جارٍ تسجيل الدخول...' : 'تسجيل الدخول'}
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-content-muted">
          ليس لديك حساب؟{' '}
          <Link to="/register" className="font-bold text-primary hover:text-primary-hover">
            إنشاء حساب طالب
          </Link>
        </p>
      </Card>
    </div>
  );
}
