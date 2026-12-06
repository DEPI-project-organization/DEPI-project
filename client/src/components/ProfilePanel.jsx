import { useState } from 'react';
import { useAuth } from '../../context/auth-context';
import useProfile from '../../hooks/useProfile';
import { CardSection } from '../ui/Card';
import Button from '../ui/Button';
import Alert from '../ui/Alert';
import { useToast } from '../ui/toast-context';
import { TextInput } from '../ui/FormFields';
import { LoadingState, ErrorState } from '../ui/FeedbackStates';
import { getApiErrorMessage } from '../../utils/apiError';
import {
  validateChangePasswordForm,
  hasErrors,
} from '../../utils/validation';
import { roleLabel } from '../../utils/role';

const INITIAL_PASSWORD_VALUES = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: '',
};

export default function ProfilePanel() {
  const { logout } = useAuth();
  const { loading, error, profile, retry, saveName, changePassword } = useProfile();
  const toast = useToast();

  const [editingName, setEditingName] = useState(false);
  const [nameValue, setNameValue] = useState('');
  const [nameFieldError, setNameFieldError] = useState('');
  const [nameSubmitError, setNameSubmitError] = useState('');
  const [savingName, setSavingName] = useState(false);

  const [passwordValues, setPasswordValues] = useState(INITIAL_PASSWORD_VALUES);
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordFormError, setPasswordFormError] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);

  function startEditName() {
    setNameValue(profile?.name || '');
    setNameFieldError('');
    setNameSubmitError('');
    setEditingName(true);
  }

  function cancelEditName() {
    setEditingName(false);
    setNameValue('');
    setNameFieldError('');
    setNameSubmitError('');
  }

  async function handleSaveName() {
    if (savingName) return;

    const trimmed = nameValue.trim();
    if (trimmed.length < 2) {
      setNameFieldError('الرجاء إدخال الاسم (حرفان على الأقل)');
      return;
    }

    setSavingName(true);
    setNameFieldError('');
    setNameSubmitError('');

    try {
      await saveName(trimmed);
      setEditingName(false);
      toast.success('تم تحديث الاسم بنجاح');
    } catch (saveError) {
      setNameSubmitError(getApiErrorMessage(saveError));
    } finally {
      setSavingName(false);
    }
  }

  function handlePasswordChange(event) {
    const { name, value } = event.target;
    setPasswordValues((current) => ({ ...current, [name]: value }));
    setPasswordErrors((current) => ({ ...current, [name]: undefined }));
  }

  async function handlePasswordSubmit(event) {
    event.preventDefault();
    if (changingPassword) return;

    const validationErrors = validateChangePasswordForm(passwordValues);
    setPasswordErrors(validationErrors);
    setPasswordFormError('');

    if (hasErrors(validationErrors)) return;

    setChangingPassword(true);

    try {
      const result = await changePassword({
        currentPassword: passwordValues.currentPassword,
        newPassword: passwordValues.newPassword,
      });
      setPasswordValues(INITIAL_PASSWORD_VALUES);
      toast.success(result?.message || 'تم تغيير كلمة المرور بنجاح');
    } catch (submitError) {
      setPasswordFormError(getApiErrorMessage(submitError));
    } finally {
      setChangingPassword(false);
    }
  }

  return (
    <>
      {loading && <LoadingState label="جارٍ تحميل بيانات الحساب..." />}

      {!loading && error && <ErrorState message={error} onRetry={retry} />}

      {!loading && !error && profile && (
        <>
          <CardSection title="بيانات الحساب">
            <div className="space-y-4 py-2 text-right text-base text-content">
              {editingName ? (
                <TextInput
                  label="الاسم الكامل"
                  name="name"
                  value={nameValue}
                  onChange={(event) => {
                    setNameValue(event.target.value);
                    setNameFieldError('');
                  }}
                  error={nameFieldError}
                  autoFocus
                />
              ) : (
                <div className="flex items-center justify-between gap-4 border-b border-line-soft pb-3">
                  <span className="text-content-muted">الاسم الكامل</span>
                  <span className="font-semibold">{profile.name || '—'}</span>
                </div>
              )}

              <div className="flex items-center justify-between gap-4 border-b border-line-soft pb-3">
                <span className="text-content-muted">البريد الإلكتروني</span>
                <span className="font-semibold" dir="ltr">
                  {profile.email || '—'}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-content-muted">نوع الحساب</span>
                <span className="font-semibold">{roleLabel(profile.role)}</span>
              </div>
            </div>

            {nameSubmitError && (
              <Alert className="mt-4">{nameSubmitError}</Alert>
            )}

            <div className="mt-4 flex gap-3">
              {editingName ? (
                <>
                  <Button
                    variant="primary"
                    onClick={handleSaveName}
                    disabled={savingName}
                  >
                    {savingName ? 'جارٍ الحفظ...' : 'حفظ'}
                  </Button>
                  <Button variant="secondary" onClick={cancelEditName}>
                    إلغاء
                  </Button>
                </>
              ) : (
                <Button variant="secondary" onClick={startEditName}>
                  تعديل الاسم
                </Button>
              )}
            </div>
          </CardSection>

          <CardSection title="تغيير كلمة المرور" className="mt-6">
            <form onSubmit={handlePasswordSubmit} noValidate className="space-y-4">
              <Alert>{passwordFormError}</Alert>

              <TextInput
                label="كلمة المرور الحالية"
                type="password"
                name="currentPassword"
                autoComplete="current-password"
                value={passwordValues.currentPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.currentPassword}
              />

              <TextInput
                label="كلمة المرور الجديدة"
                type="password"
                name="newPassword"
                autoComplete="new-password"
                value={passwordValues.newPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.newPassword}
              />

              <TextInput
                label="تأكيد كلمة المرور الجديدة"
                type="password"
                name="confirmPassword"
                autoComplete="new-password"
                value={passwordValues.confirmPassword}
                onChange={handlePasswordChange}
                error={passwordErrors.confirmPassword}
              />

              <Button type="submit" variant="primary" disabled={changingPassword}>
                {changingPassword ? 'جارٍ التغيير...' : 'تغيير كلمة المرور'}
              </Button>
            </form>
          </CardSection>
        </>
      )}

      <div className="mt-6 flex">
        <Button variant="secondary" onClick={logout}>
          تسجيل الخروج
        </Button>
      </div>
    </>
  );
}
