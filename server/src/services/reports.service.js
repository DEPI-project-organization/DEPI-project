import { pool, query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';
import { createNotification } from './notifications.service.js';
import { recordEvent } from './audit.service.js';

function toReport(row) {
  return {
    id: Number(row.id),
    userId: Number(row.user_id),
    studentName: row.student_name,
    type: row.type,
    location: row.location,
    description: row.description,
    otherText: row.other_text ?? null,
    imageUrl: row.image_url,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
  };
}

const REPORT_SELECT = `
  SELECT r.*, u.name AS student_name
  FROM reports r
  JOIN users u ON u.id = r.user_id
`;

const REPORT_SELECT_WITH_RATING = `
  SELECT r.*, u.name AS student_name,
         pr.stars AS rating_stars, pr.comment AS rating_comment
  FROM reports r
  JOIN users u ON u.id = r.user_id
  LEFT JOIN report_ratings pr ON pr.report_id = r.id AND pr.user_id = r.user_id
`;

function ratingFromRow(row) {
  if (row.rating_stars === undefined || row.rating_stars === null) return null;
  return { stars: row.rating_stars, comment: row.rating_comment };
}

function toReportWithRating(row) {
  return { ...toReport(row), rating: ratingFromRow(row) };
}

export async function createReport(
  user,
  { type, location, description, otherText },
  file,
  executor = { query }
) {
  const imageUrl = file ? `/uploads/${file.filename}` : null;
  const trimmedOtherText = typeof otherText === 'string' ? otherText.trim() : '';
  const storedOtherText = type === 'other' && trimmedOtherText !== '' ? trimmedOtherText : null;

  const { rows } = await executor.query(
    `
      INSERT INTO reports (user_id, type, location, description, image_url, other_text)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `,
    [user.id, type, location.trim(), description.trim(), imageUrl, storedOtherText]
  );

  return toReport({ ...rows[0], student_name: user.name });
}

export async function getReportStats(executor = { query }) {
  const { rows } = await executor.query(
    `SELECT status, COUNT(*)::int AS count FROM reports GROUP BY status`
  );
  const stats = { total: 0, newCount: 0 };
  for (const row of rows) {
    stats.total += row.count;
    if (row.status === 'new') stats.newCount = row.count;
  }
  return stats;
}

export async function listReports(user, { status, search, page = 1, limit = 100 } = {}, executor = { query }) {
  const conditions = [];
  const params = [];

  if (user.role !== 'admin') {
    params.push(user.id);
    conditions.push(`r.user_id = $${params.length}`);
  }

  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    const index = params.length;
    conditions.push(
      `(r.description ILIKE $${index} OR r.location ILIKE $${index} OR u.name ILIKE $${index})`
    );
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const { rows } = await executor.query(
    `${REPORT_SELECT_WITH_RATING} ${where} ORDER BY r.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, safeLimit, offset]
  );

  const { rows: countRows } = await executor.query(
    `SELECT COUNT(*)::int AS total FROM reports r JOIN users u ON u.id = r.user_id ${where}`,
    params
  );

  return {
    reports: rows.map(toReportWithRating),
    total: countRows[0].total,
  };
}

async function findReportRow(reportId, executor = { query }) {
  const { rows } = await executor.query(`${REPORT_SELECT} WHERE r.id = $1`, [reportId]);
  return rows[0] || null;
}

function assertOwnerOrAdmin(row, user) {
  if (!row) {
    throw new ApiError(404, 'البلاغ غير موجود');
  }
  if (user.role !== 'admin' && Number(row.user_id) !== Number(user.id)) {
    throw new ApiError(403, 'ليست لديك صلاحية لعرض هذا البلاغ');
  }
}

export async function getReport(reportId, user, executor = { query }) {
  const { rows } = await executor.query(`${REPORT_SELECT_WITH_RATING} WHERE r.id = $1`, [reportId]);
  const row = rows[0];
  assertOwnerOrAdmin(row, user);

  return toReportWithRating(row);
}

const REPORT_STATUS_TRANSITIONS = {
  new: ['in_progress', 'done', 'rejected'],
  in_progress: ['done', 'rejected'],
  done: [],
  rejected: [],
};

export async function updateReportStatus(reportId, { status, rejectReason }, admin, executor = null) {
  const ownsClient = executor === null;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows: existing } = await client.query(`${REPORT_SELECT} WHERE r.id = $1`, [reportId]);
    const row = existing[0];

    if (!row) {
      throw new ApiError(404, 'البلاغ غير موجود');
    }

    if (row.status === status) {
      throw new ApiError(400, 'البلاغ في هذه الحالة بالفعل');
    }

    const allowedNextStatuses = REPORT_STATUS_TRANSITIONS[row.status] || [];
    if (!allowedNextStatuses.includes(status)) {
      throw new ApiError(400, 'لا يمكن إعادة فتح بلاغ مغلق دون صلاحية واضحة');
    }

    const storedReason = status === 'rejected' ? rejectReason.trim() : null;

    const { rows: updatedRows } = await client.query(
      `
        UPDATE reports
        SET status = $1, reject_reason = $2
        WHERE id = $3
        RETURNING *
      `,
      [status, storedReason, reportId]
    );

    await recordEvent(client, {
      action: 'report.status_changed',
      entityType: 'report',
      entityId: reportId,
      actor: admin,
      before: { status: row.status },
      after: { status },
      reason: storedReason,
    });

    const statusLabel =
      status === 'in_progress' ? 'قيد التنفيذ' : status === 'done' ? 'تمت المعالجة' : 'مرفوض';

    await createNotification(client, {
      userId: Number(row.user_id),
      text: `تم تحديث حالة بلاغك (${row.location}) إلى: ${statusLabel}`,
      link: `/student/reports/${reportId}`,
    });

    if (ownsClient) await client.query('COMMIT');

    return toReport({ ...updatedRows[0], student_name: row.student_name });
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

export async function listComments(reportId, user, executor = { query }) {
  const { rows } = await executor.query(
    `
      SELECT r.user_id AS owner_id,
             c.id AS comment_id, c.user_id AS comment_user_id,
             u.name AS user_name, u.role AS user_role,
             c.text, c.created_at
      FROM reports r
      LEFT JOIN report_comments c ON c.report_id = r.id
      LEFT JOIN users u ON u.id = c.user_id
      WHERE r.id = $1
      ORDER BY c.created_at DESC
    `,
    [reportId]
  );

  if (rows.length === 0) {
    throw new ApiError(404, 'البلاغ غير موجود');
  }

  if (user.role !== 'admin' && Number(user.id) !== Number(rows[0].owner_id)) {
    throw new ApiError(403, 'ليست لديك صلاحية لعرض هذا البلاغ');
  }

  return rows
    .filter((comment) => comment.comment_id !== null)
    .map((comment) => ({
      id: Number(comment.comment_id),
      userId: Number(comment.comment_user_id),
      userName: comment.user_name,
      userRole: comment.user_role,
      isAdmin: comment.user_role === 'admin',
      text: comment.text,
      createdAt: comment.created_at,
    }));
}

export async function addComment(reportId, user, text, executor = { query }) {
  const row = await findReportRow(reportId, executor);
  assertOwnerOrAdmin(row, user);

  const { rows } = await executor.query(
    `
      INSERT INTO report_comments (report_id, user_id, text)
      VALUES ($1, $2, $3)
      RETURNING id, user_id, text, created_at
    `,
    [reportId, user.id, text.trim()]
  );

  return {
    id: Number(rows[0].id),
    userId: Number(rows[0].user_id),
    userName: user.name,
    userRole: user.role,
    isAdmin: user.role === 'admin',
    text: rows[0].text,
    createdAt: rows[0].created_at,
  };
}

export async function addRating(reportId, user, { stars, comment }) {
  const row = await findReportRow(reportId);

  if (!row) {
    throw new ApiError(404, 'البلاغ غير موجود');
  }

  if (Number(row.user_id) !== Number(user.id)) {
    throw new ApiError(403, 'يمكنك فقط تقييم بلاغاتك');
  }

  if (row.status !== 'done') {
    throw new ApiError(400, 'يمكن تقييم البلاغ فقط بعد اكتمال معالجتها');
  }

  try {
    const { rows } = await query(
      `
        INSERT INTO report_ratings (report_id, user_id, stars, comment)
        VALUES ($1, $2, $3, $4)
        RETURNING stars, comment, created_at
      `,
      [reportId, user.id, stars, comment?.trim() || null]
    );

    return { stars: rows[0].stars, comment: rows[0].comment };
  } catch (error) {
    if (error.code === '23505') {
      throw new ApiError(409, 'لقد قيّمت هذا البلاغ من قبل');
    }
    throw error;
  }
}
