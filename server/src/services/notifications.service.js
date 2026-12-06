import { query } from '../config/database.js';

export async function createNotification(executor, { userId, text, link = null }) {
  const { rows } = await executor.query(
    `
      INSERT INTO notifications (user_id, text, link)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, text, link, is_read, created_at
    `,
    [userId, text, link]
  );

  return rows[0];
}

export async function listNotifications(userId) {
  const { rows } = await query(
    `
      SELECT id, text, link, is_read, created_at
      FROM notifications
      WHERE user_id = $1
      ORDER BY created_at DESC
      LIMIT 100
    `,
    [userId]
  );

  return rows.map((row) => ({
    id: Number(row.id),
    text: row.text,
    link: row.link,
    isRead: row.is_read,
    createdAt: row.created_at,
  }));
}

export async function unreadCount(userId, executor = { query }) {
  const { rows } = await executor.query(
    'SELECT COUNT(*)::int AS count FROM notifications WHERE user_id = $1 AND is_read = FALSE',
    [userId]
  );

  return rows[0].count;
}

export async function markAsRead(userId, notificationId, executor = { query }) {
  const { rows } = await executor.query(
    `
      UPDATE notifications
      SET is_read = TRUE
      WHERE id = $1 AND user_id = $2
      RETURNING id
    `,
    [notificationId, userId]
  );

  return rows.length > 0;
}

export async function markAllAsRead(userId, executor = { query }) {
  await executor.query(
    'UPDATE notifications SET is_read = TRUE WHERE user_id = $1 AND is_read = FALSE',
    [userId]
  );
}

export async function notifyAdmins({ text, link = null, excludeUserId = null }, executor = { query }) {
  return notifyRole('admin', { text, link, excludeUserId }, executor);
}

export async function notifyStudents({ text, link = null, excludeUserId = null }, executor = { query }) {
  return notifyRole('student', { text, link, excludeUserId }, executor);
}

async function notifyRole(role, { text, link, excludeUserId }, executor) {
  const { rows } = await executor.query(
    `
      SELECT id FROM users
      WHERE role = $1 AND ($2::int IS NULL OR id <> $2::int)
    `,
    [role, excludeUserId]
  );

  for (const row of rows) {
    await createNotification(executor, { userId: Number(row.id), text, link });
  }

  return rows.length;
}
