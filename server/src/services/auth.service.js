import { query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';
import { hashPassword, comparePassword } from '../utils/password.js';
import { signToken } from '../utils/token.js';

export function toPublicUser(row) {
  return {
    id: Number(row.id),
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: row.created_at,
  };
}

export async function register({ name, email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const existing = await query('SELECT 1 FROM users WHERE email = $1', [normalizedEmail]);
  if (existing.rows.length > 0) {
    throw new ApiError(409, 'هذا البريد الإلكتروني مسجل بالفعل');
  }

  const passwordHash = await hashPassword(password);

  const { rows } = await query(
    `
      INSERT INTO users (name, email, password_hash, role)
      VALUES ($1, $2, $3, 'student')
      RETURNING id, name, email, role, created_at
    `,
    [name.trim(), normalizedEmail, passwordHash]
  );

  const user = toPublicUser(rows[0]);
  return { token: signToken(user), user };
}

export async function login({ email, password }) {
  const normalizedEmail = email.trim().toLowerCase();

  const { rows } = await query(
    'SELECT id, name, email, role, password_hash FROM users WHERE email = $1',
    [normalizedEmail]
  );

  const row = rows[0];
  const valid =
    row && (await comparePassword(password, row.password_hash));

  if (!valid) {
    throw new ApiError(401, 'البريد الإلكتروني أو كلمة المرور غير صحيحة');
  }

  const user = toPublicUser(row);
  return { token: signToken(user), user };
}

export async function getMe(userId) {
  const { rows } = await query(
    'SELECT id, name, email, role, created_at FROM users WHERE id = $1',
    [userId]
  );

  if (!rows[0]) {
    throw new ApiError(404, 'المستخدم غير موجود');
  }

  return toPublicUser(rows[0]);
}
