export function getApiErrorMessage(error) {
  const serverMessage =
    error?.response?.data?.message || error?.response?.data?.error;

  if (typeof serverMessage === 'string' && serverMessage.trim()) {
    return serverMessage;
  }

  if (error?.response) {
    if (error.response.status === 401) {
      return 'انتهت الجلسة أو غير مصرح، الرجاء تسجيل الدخول';
    }
    if (error.response.status === 403) {
      return 'ليست لديك صلاحية لتنفيذ هذا الإجراء';
    }
    if (error.response.status === 404) {
      return 'العنصر المطلوب غير موجود';
    }
    if (error.response.status === 409) {
      return 'تعارض في البيانات، الرجاء المحاولة مرة أخرى';
    }
    if (error.response.status >= 500) {
      return 'حدث خطأ في الخادم. حاول مرة أخرى لاحقاً';
    }
    return 'تعذر إتمام الطلب. حاول مرة أخرى';
  }

  return 'تعذر الاتصال بالخادم. تحقق من اتصالك وحاول مرة أخرى';
}
