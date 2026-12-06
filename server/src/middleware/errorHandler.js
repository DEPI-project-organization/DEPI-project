import { sendError } from '../utils/response.js';

export default function errorHandler(error, _req, res, _next) {
  let statusCode = Number.isInteger(error?.statusCode) ? error.statusCode : 500;
  let message = error?.message;

  if (error?.code === '23505') {
    statusCode = 409;
    message = error.constraint === 'users_email_unique'
      ? 'هذا البريد الإلكتروني مسجل بالفعل'
      : 'القيمة المُدخلة مكررة';
  } else if (error?.code === '23503') {
    statusCode = 400;
    message = 'المرجع المطلوب غير موجود';
  } else if (error?.code === '23514' || error?.code === '22P02') {
    statusCode = 400;
    message = 'البيانات المُدخلة غير صالحة';
  }

  if (statusCode >= 500) {
    console.error('Unhandled server error:', error);
    message = 'حدث خطأ في الخادم، حاول مرة أخرى لاحقاً';
  }

  return sendError(res, statusCode, message);
}
