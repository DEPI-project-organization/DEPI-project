// ===== FILE: client/src/utils/validation.js =====
// استبدلي محتوى الملف ده بالكامل بالمحتوى اللي تحت السطر ده

export const MIN_PASSWORD_LENGTH = 6;

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function validateLoginForm(values) {
  const errors = {};

  if (!values.email.trim()) {
    errors.email = 'الرجاء إدخال البريد الإلكتروني';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'صيغة البريد الإلكتروني غير صحيحة';
  }

  if (!values.password) {
    errors.password = 'الرجاء إدخال كلمة المرور';
  }

  return errors;
}

export function validateRegisterForm(values) {
  const errors = {};

  if (!values.name.trim()) {
    errors.name = 'الرجاء إدخال الاسم الكامل';
  }

  if (!values.email.trim()) {
    errors.email = 'الرجاء إدخال البريد الإلكتروني';
  } else if (!isValidEmail(values.email)) {
    errors.email = 'صيغة البريد الإلكتروني غير صحيحة';
  }

  if (!values.password) {
    errors.password = 'الرجاء إدخال كلمة المرور';
  } else if (values.password.length < MIN_PASSWORD_LENGTH) {
    errors.password = `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف`;
  }

  if (!values.confirmPassword) {
    errors.confirmPassword = 'الرجاء تأكيد كلمة المرور';
  } else if (values.confirmPassword !== values.password) {
    errors.confirmPassword = 'كلمة المرور غير متطابقة';
  }

  return errors;
}

export function hasErrors(errors) {
  return Object.keys(errors).length > 0;
}

export function validateChangePasswordForm({ currentPassword, newPassword, confirmPassword }) {
  const errors = {};

  if (!currentPassword) {
    errors.currentPassword = 'الرجاء إدخال كلمة المرور الحالية';
  }

  if (!newPassword) {
    errors.newPassword = 'الرجاء إدخال كلمة المرور الجديدة';
  } else if (newPassword.length < MIN_PASSWORD_LENGTH) {
    errors.newPassword = `كلمة المرور يجب ألا تقل عن ${MIN_PASSWORD_LENGTH} أحرف`;
  }

  if (!confirmPassword) {
    errors.confirmPassword = 'الرجاء تأكيد كلمة المرور';
  } else if (confirmPassword !== newPassword) {
    errors.confirmPassword = 'كلمة المرور غير متطابقة';
  }

  return errors;
}

export function todayISO() {
  const today = new Date();
  const pad = (value) => String(value).padStart(2, '0');
  return `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png'];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export function validateImageFile(file) {
  if (!file) return 'الرجاء اختيار صورة';
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'يجب أن تكون الصورة بصيغة JPG أو PNG فقط';
  }
  if (file.size > MAX_IMAGE_SIZE) {
    return 'حجم الصورة يجب ألا يتجاوز 5 ميجابايت';
  }
  return null;
}

export function validateReportForm({ location, description, image, type, otherText }) {
  const errors = {};
  const trimmedOtherText = typeof otherText === 'string' ? otherText.trim() : '';

  if (!location.trim()) {
    errors.location = 'الرجاء إدخال مكان العطل';
  }

  if (!description.trim()) {
    errors.description = 'الرجاء إدخال وصف المشكلة';
  } else if (description.trim().length < 10) {
    errors.description = 'وصف المشكلة قصير جداً (10 أحرف على الأقل)';
  }

  if (type === 'other') {
    if (!trimmedOtherText) {
      errors.otherText = 'الرجاء إدخال نص العطل الآخر';
    }
  } else if (trimmedOtherText) {
    errors.otherText = 'نص العطل الآخر يُسمح فقط مع نوع "أخرى"';
  }

  if (image) {
    const imageError = validateImageFile(image);
    if (imageError) errors.image = imageError;
  }

  return errors;
}

export function validateBookingForm({ roomId, date, startTime, endTime, reason }) {
  const errors = {};

  if (!roomId) {
    errors.hall = 'الرجاء اختيار قاعة';
  }

  if (!date) {
    errors.date = 'الرجاء اختيار تاريخ الحجز';
  } else if (date < todayISO()) {
    errors.date = 'لا يمكن اختيار تاريخ سابق لليوم';
  }

  if (!startTime) {
    errors.startTime = 'الرجاء اختيار وقت البداية';
  }

  if (!endTime) {
    errors.endTime = 'الرجاء اختيار وقت النهاية';
  } else if (startTime && endTime <= startTime) {
    errors.endTime = 'وقت النهاية يجب أن يكون بعد وقت البداية';
  }

  if (!reason || !reason.trim()) {
    errors.reason = 'الرجاء إدخال سبب الحجز';
  }

  return errors;
}
