import ApiError from '../utils/ApiError.js';
import { isNonEmptyString } from './validate.js';

export const ANNOUNCEMENT_KINDS = ['event', 'decision', 'lost', 'found'];
export const ANNOUNCEMENT_STATUSES = ['pending', 'approved', 'rejected'];

export function validateCreateAnnouncement(req) {
  const { kind, title, body, contact } = req.body || {};

  if (!ANNOUNCEMENT_KINDS.includes(kind)) {
    throw new ApiError(400, 'نوع الإعلان غير صالح');
  }

  if (!isNonEmptyString(title) || title.trim().length < 3) {
    throw new ApiError(400, 'الرجاء إدخال عنوان الإعلان (3 أحرف على الأقل)');
  }

  if (!isNonEmptyString(body) || body.trim().length < 5) {
    throw new ApiError(400, 'الرجاء إدخال نص الإعلان (5 أحرف على الأقل)');
  }

  if (contact !== undefined && contact !== null && typeof contact !== 'string') {
    throw new ApiError(400, 'بيانات التواصل غير صالحة');
  }
}

export function validateRejectAnnouncement(req) {
  const { rejectReason } = req.body || {};

  if (!isNonEmptyString(rejectReason)) {
    throw new ApiError(400, 'سبب الرفض إلزامي عند رفض الإعلان');
  }
}
