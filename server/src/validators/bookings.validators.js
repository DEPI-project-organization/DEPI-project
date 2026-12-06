import ApiError from '../utils/ApiError.js';
import { isNonEmptyString } from './validate.js';

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export function validateCreateBooking(req) {
  const { roomId, date, startTime, endTime, reason } = req.body || {};

  if (!Number.isInteger(Number(roomId))) {
    throw new ApiError(400, 'الرجاء اختيار قاعة صالحة');
  }

  if (!DATE_PATTERN.test(date || '')) {
    throw new ApiError(400, 'التاريخ يجب أن يكون بصيغة YYYY-MM-DD');
  }

  if (!TIME_PATTERN.test(startTime || '') || !TIME_PATTERN.test(endTime || '')) {
    throw new ApiError(400, 'وقت الحجز غير صالح');
  }

  if (endTime <= startTime) {
    throw new ApiError(400, 'وقت النهاية يجب أن يكون بعد وقت البداية');
  }

  if (reason !== undefined && reason !== null && !isNonEmptyString(reason)) {
    throw new ApiError(400, 'سبب الحجز غير صالح');
  }
}

export function validateRejectBooking(req) {
  const { rejectReason } = req.body || {};

  if (!isNonEmptyString(rejectReason)) {
    throw new ApiError(400, 'سبب الرفض إلزامي عند رفض الحجز');
  }
}
