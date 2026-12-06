import rateLimit from 'express-rate-limit';
import ApiError from '../utils/ApiError.js';

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res, next) => {
    next(new ApiError(429, 'تم تجاوز عدد المحاولات المسموح به، الرجاء المحاولة لاحقًا'));
  },
});
