import { pool, query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';
import { createNotification } from './notifications.service.js';
import { recordEvent } from './audit.service.js';

function toAnnouncement(row) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    userName: row.user_name,
    kind: row.kind,
    title: row.title,
    body: row.body,
    contact: row.contact,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
  };
}

const ANNOUNCEMENT_SELECT = `
  SELECT a.*, u.name AS user_name
  FROM announcements a
  JOIN users u ON u.id = a.user_id
`;

export async function getAnnouncementStats(executor = { query }) {
  const { rows } = await executor.query(
    `SELECT COUNT(*)::int AS pending FROM announcements WHERE status = 'pending'`
  );
  return { pending: rows[0].pending };
}

export async function listPublished({ page = 1, limit = 100 } = {}) {
  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;
  const { rows } = await query(
    `${ANNOUNCEMENT_SELECT} WHERE a.status = 'approved' ORDER BY a.created_at DESC LIMIT $1 OFFSET $2`,
    [safeLimit, offset]
  );
  return rows.map(toAnnouncement);
}

export async function getAnnouncement(announcementId, user) {
  const { rows } = await query(`${ANNOUNCEMENT_SELECT} WHERE a.id = $1`, [announcementId]);
  const row = rows[0];

  if (!row) {
    throw new ApiError(404, 'الإعلان غير موجود');
  }

  if (
    row.status !== 'approved' &&
    user.role !== 'admin' &&
    Number(row.user_id) !== Number(user.id)
  ) {
    throw new ApiError(404, 'الإعلان غير موجود');
  }

  return toAnnouncement(row);
}

export async function createStudentAnnouncement(user, { kind, title, body, contact }) {
  const { rows } = await query(
    `
      INSERT INTO announcements (user_id, kind, title, body, contact, status)
      VALUES ($1, $2, $3, $4, $5, 'pending')
      RETURNING *
    `,
    [user.id, kind, title.trim(), body.trim(), contact?.trim() || null]
  );

  return toAnnouncement({ ...rows[0], user_name: user.name });
}

export async function createOfficialAnnouncement(admin, { kind, title, body, contact }, executor = null) {
  const ownsClient = executor === null;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows } = await client.query(
      `
        INSERT INTO announcements (user_id, kind, title, body, contact, status)
        VALUES ($1, $2, $3, $4, $5, 'approved')
        RETURNING *
      `,
      [admin.id, kind, title.trim(), body.trim(), contact?.trim() || null]
    );

    await recordEvent(client, {
      action: 'announcement.official_created',
      entityType: 'announcement',
      entityId: Number(rows[0].id),
      actor: admin,
      before: null,
      after: { status: rows[0].status, kind: rows[0].kind },
    });

    if (ownsClient) await client.query('COMMIT');

    return toAnnouncement({ ...rows[0], user_name: admin.name });
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

export async function listMine(user) {
  const { rows } = await query(
    `${ANNOUNCEMENT_SELECT} WHERE a.user_id = $1 ORDER BY a.created_at DESC`,
    [user.id]
  );
  return rows.map(toAnnouncement);
}

export async function listReview(
  { status, search, page = 1, limit = 100 } = {},
  executor = { query }
) {
  const conditions = [`u.role <> 'admin'`];
  const params = [];

  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`a.status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    const index = params.length;
    conditions.push(`(a.title ILIKE $${index} OR a.body ILIKE $${index})`);
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  const where = `WHERE ${conditions.join(' AND ')}`;

  const { rows } = await executor.query(
    `${ANNOUNCEMENT_SELECT} ${where} ORDER BY a.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, safeLimit, offset]
  );
  return rows.map(toAnnouncement);
}

async function reviewDecision(announcementId, status, rejectReason, admin, executor = null) {
  const ownsClient = executor === null;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows: existing } = await client.query(
      `${ANNOUNCEMENT_SELECT} WHERE a.id = $1`,
      [announcementId]
    );

    const row = existing[0];
    if (!row) {
      throw new ApiError(404, 'الإعلان غير موجود');
    }

    if (row.status !== 'pending') {
      throw new ApiError(400, 'تمت مراجعة هذا الإعلان بالفعل');
    }

    const { rows } = await client.query(
      `
        UPDATE announcements
        SET status = $1, reject_reason = $2
        WHERE id = $3
        RETURNING *
      `,
      [status, rejectReason || null, announcementId]
    );

    await recordEvent(client, {
      action: status === 'approved' ? 'announcement.approved' : 'announcement.rejected',
      entityType: 'announcement',
      entityId: announcementId,
      actor: admin,
      before: { status: row.status },
      after: { status },
      reason: rejectReason || null,
    });

    await createNotification(client, {
      userId: Number(row.user_id),
      text:
        status === 'approved'
          ? `تمت الموافقة على إعلانك: ${row.title}`
          : `تم رفض إعلانك: ${row.title}`,
      link: '/student/announcements',
    });

    if (ownsClient) await client.query('COMMIT');

    return toAnnouncement({ ...rows[0], user_name: row.user_name });
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

export async function approveAnnouncement(announcementId, admin, executor = null) {
  return reviewDecision(announcementId, 'approved', null, admin, executor);
}

export async function rejectAnnouncement(announcementId, rejectReason, admin, executor = null) {
  return reviewDecision(announcementId, 'rejected', rejectReason.trim(), admin, executor);
}
