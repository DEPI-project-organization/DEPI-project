import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';

export async function authenticate(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');

    if (scheme !== 'Bearer' || !token) {
      throw new ApiError(401, 'توكن المصادقة مفقود');
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch {
      throw new ApiError(401, 'توكن المصادقة غير صالح أو منتهي الصلاحية');
    }

    const { rows } = await query(
      'SELECT id, name, email, role, password_changed_at FROM users WHERE id = $1',
      [payload.sub]
    );

    const user = rows[0];
    if (!user) {
      throw new ApiError(401, 'حساب المستخدم غير موجود');
    }

    if (user.password_changed_at && payload.iat) {
      // iat is whole seconds; floor changedAt so a token issued after the
      // change (same second, fractional timestamp) is not rejected.
      const changedAt = Math.floor(new Date(user.password_changed_at).getTime() / 1000);
      if (payload.iat < changedAt) {
        throw new ApiError(401, 'توكن المصادقة غير صالح أو منتهي الصلاحية');
      }
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

export function requireRole(...roles) {
  return function roleGuard(req, _res, next) {
    if (!req.user) {
      return next(new ApiError(401, 'يجب تسجيل الدخول أولاً'));
    }

    if (!roles.includes(req.user.role)) {
      return next(new ApiError(403, 'ليس لديك صلاحية للوصول إلى هذا المورد'));
    }

    return next();
  };
}

export const requireAdmin = requireRole('admin');
export const requireStudent = requireRole('student');
