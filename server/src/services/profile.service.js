import { query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { toPublicUser } from './auth.service.js';

export async function getProfile(userId) {
  const { rows } = await query(
    'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
    [userId]
  );

  if (!rows[0]) {
    throw new ApiError(404, 'المستخدم غير موجود');
  }

  return toPublicUser(rows[0]);
}

export async function updateProfile(userId, { name }) {
  const { rows } = await query(
    `
      UPDATE users
      SET name = $1
      WHERE id = $2
      RETURNING id, name, email, role, created_at
    `,
    [name.trim(), userId]
  );

  return toPublicUser(rows[0]);
}

export async function changePassword(userId, { currentPassword, newPassword }) {
  const { rows } = await query('SELECT password_hash FROM users WHERE id = $1', [userId]);
  const row = rows[0];

  if (!row || !(await comparePassword(currentPassword, row.password_hash))) {
    throw new ApiError(401, 'كلمة المرور الحالية غير صحيحة');
  }

  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    throw new ApiError(400, 'كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل');
  }

  const passwordHash = await hashPassword(newPassword);
  await query('UPDATE users SET password_hash = $1, password_changed_at = NOW() WHERE id = $2', [passwordHash, userId]);
}
