import ApiError from '../utils/ApiError.js';

export default function notFound(_req, _res, next) {
  next(new ApiError(404, 'المسار المطلوب غير موجود'));
}
