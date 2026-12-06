import ApiError from '../utils/ApiError.js';
import { isEmail, isNonEmptyString } from './validate.js';

export function validateRegister(req) {
  const { name, email, password } = req.body || {};

  if (!isNonEmptyString(name) || name.trim().length < 2) {
    throw new ApiError(400, 'الرجاء إدخال الاسم (حرفان على الأقل)');
  }

  if (!isEmail(email)) {
    throw new ApiError(400, 'الرجاء إدخال بريد إلكتروني صحيح');
  }

  if (typeof password !== 'string' || password.length < 6) {
    throw new ApiError(400, 'كلمة المرور يجب أن تكون 6 أحرف على الأقل');
  }
}

export function validateLogin(req) {
  const { email, password } = req.body || {};

  if (!isEmail(email)) {
    throw new ApiError(400, 'الرجاء إدخال بريد إلكتروني صحيح');
  }

  if (!isNonEmptyString(password)) {
    throw new ApiError(400, 'الرجاء إدخال كلمة المرور');
  }
}
