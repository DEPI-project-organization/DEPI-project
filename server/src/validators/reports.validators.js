import ApiError from '../utils/ApiError.js';
import { isNonEmptyString } from './validate.js';

export const REPORT_TYPES = ['electricity', 'ac', 'furniture', 'internet', 'other'];
export const REPORT_STATUSES_API = ['in_progress', 'done', 'rejected'];
export const REJECT_REASON_MAX_LENGTH = 500;

export function validateCreateReport(req) {
  const { type, location, description, otherText } = req.body || {};

  if (!REPORT_TYPES.includes(type)) {
    throw new ApiError(400, 'نوع العطل غير صالح');
  }

  if (type === 'other') {
    if (!isNonEmptyString(otherText)) {
      throw new ApiError(400, 'الرجاء إدخال نص العطل الآخر');
    }
  } else if (otherText !== undefined && otherText !== null && String(otherText).trim() !== '') {
    throw new ApiError(400, 'نص العطل الآخر يُسمح فقط مع نوع "أخرى"');
  }

  if (!isNonEmptyString(location)) {
    throw new ApiError(400, 'الرجاء إدخال مكان العطل');
  }

  if (!isNonEmptyString(description) || description.trim().length < 5) {
    throw new ApiError(400, 'الرجاء إدخال وصف واضح للمشكلة (5 أحرف على الأقل)');
  }
}

export function validateStatusUpdate(req) {
  const { status, rejectReason } = req.body || {};

  if (!REPORT_STATUSES_API.includes(status)) {
    throw new ApiError(400, 'الحالة الجديدة غير صالحة');
  }

  if (status === 'rejected') {
    if (!isNonEmptyString(rejectReason)) {
      throw new ApiError(400, 'سبب الرفض إلزامي عند رفض البلاغ');
    }

    if (rejectReason.trim().length > REJECT_REASON_MAX_LENGTH) {
      throw new ApiError(400, `سبب الرفض لا يتجاوز ${REJECT_REASON_MAX_LENGTH} حرف`);
    }
  }
}

export function validateComment(req) {
  const { text } = req.body || {};

  if (!isNonEmptyString(text)) {
    throw new ApiError(400, 'الرجاء إدخال نص التعليق');
  }
}

export function validateRating(req) {
  const { stars, comment } = req.body || {};

  if (!Number.isInteger(stars) || stars < 1 || stars > 5) {
    throw new ApiError(400, 'التقييم يجب أن يكون بين 1 و 5');
  }

  if (comment !== undefined && comment !== null && typeof comment !== 'string') {
    throw new ApiError(400, 'نص التقييم غير صالح');
  }
}
