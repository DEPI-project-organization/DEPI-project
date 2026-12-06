import { pool, query } from '../config/database.js';
import ApiError from '../utils/ApiError.js';
import { createNotification } from './notifications.service.js';
import { recordEvent } from './audit.service.js';

export const BOOKING_SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00'];
export const SLOT_DURATION_HOURS = 2;

function addHours(time, hours) {
  const [h, m] = time.split(':').map(Number);
  const total = h + hours;
  if (total > 23) return '23:59';
  return `${String(total).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const BOOKING_SLOT_ENDS = BOOKING_SLOTS.map((slot) => addHours(slot, SLOT_DURATION_HOURS));
const SLOT_MINUTES = SLOT_DURATION_HOURS * 60;

function todayISO() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function minutesOf(time) {
  const [hour, minute] = time.split(':').map(Number);
  return hour * 60 + minute;
}

function assertValidBookingRequest({ date, startTime, endTime }) {
  if (date < todayISO()) {
    throw new ApiError(400, 'لا يمكن الحجز في تاريخ سابق');
  }

  if (!BOOKING_SLOTS.includes(startTime)) {
    throw new ApiError(400, 'وقت البداية يجب أن يكون ضمن مواعيد الحجز المعتمدة');
  }

  if (!BOOKING_SLOT_ENDS.includes(endTime)) {
    throw new ApiError(400, 'وقت النهاية يجب أن يتوافق مع مواعيد الحجز المعتمدة');
  }

  const durationMinutes = minutesOf(endTime) - minutesOf(startTime);
  if (durationMinutes < SLOT_MINUTES || durationMinutes % SLOT_MINUTES !== 0) {
    throw new ApiError(400, 'مدة الحجز يجب أن تكون ساعتين أو مضاعفهما ضمن المواعيد المعتمدة');
  }
}

export function formatBookingDate(value) {
  if (value instanceof Date) {
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, '0');
    const day = String(value.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
  return String(value).slice(0, 10);
}

export function formatBookingTime(value) {
  return String(value).slice(0, 5);
}

export function bookingStatusNotificationText(status, row) {
  const statusLabel = status === 'approved' ? 'تمت الموافقة عليه' : 'تم رفضه';
  return `${statusLabel} حجزك في ${row.room_name} ليوم ${formatBookingDate(row.date)}`;
}

export function bookingCancelNotificationText(row) {
  return `تم إلغاء حجزك في ${row.room_name} ليوم ${formatBookingDate(row.date)}`;
}

export function toBooking(row) {
  return {
    id: Number(row.id),
    roomId: Number(row.room_id),
    roomName: row.room_name,
    userId: Number(row.user_id),
    userName: row.user_name,
    date: formatBookingDate(row.date),
    startTime: formatBookingTime(row.start_time),
    endTime: formatBookingTime(row.end_time),
    reason: row.reason,
    status: row.status,
    rejectReason: row.reject_reason,
    createdAt: row.created_at,
  };
}

const BOOKING_SELECT = `
  SELECT b.*, r.name AS room_name, u.name AS user_name
  FROM bookings b
  JOIN rooms r ON r.id = b.room_id
  JOIN users u ON u.id = b.user_id
`;

export async function expirePendingBookings(executor = { query }) {
  // Bare/default pool executor: run in an owned transaction so the bulk UPDATE and
  // its audit events commit or roll back together. An injected client or query
  // wrapper (tests): run directly — the caller owns the transaction context.
  const ownsClient = !executor || executor.query === query;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows } = await client.query(
      `UPDATE bookings SET status = 'rejected', reject_reason = 'انتهت صلاحية الحجز'
       WHERE status = 'pending' AND (date < CURRENT_DATE OR (date = CURRENT_DATE AND end_time < CURRENT_TIME))
       RETURNING id`
    );

    for (const row of rows) {
      await recordEvent(client, {
        action: 'booking.expired',
        entityType: 'booking',
        entityId: Number(row.id),
        actor: { role: 'system' },
        before: { status: 'pending' },
        after: { status: 'rejected' },
        reason: 'انتهت صلاحية الحجز',
      });
    }

    if (ownsClient) await client.query('COMMIT');
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

export async function listRooms() {
  const { rows } = await query('SELECT id, name, capacity, features FROM rooms ORDER BY id');
  return rows.map((room) => ({
    id: Number(room.id),
    name: room.name,
    capacity: room.capacity,
    features: room.features,
  }));
}

export async function getAvailableSlots(roomId, date) {
  const { rows: booked } = await query(
    `
      SELECT to_char(start_time, 'HH24:MI') AS start_time,
             to_char(end_time, 'HH24:MI') AS end_time
      FROM bookings
      WHERE room_id = $1
        AND date = $2
        AND status IN ('pending', 'approved')
    `,
    [roomId, date]
  );

  return BOOKING_SLOTS.map((slot) => {
    const slotEnd = addHours(slot, SLOT_DURATION_HOURS);
    const available = !booked.some(
      (booking) => booking.start_time < slotEnd && booking.end_time > slot
    );
    return { slot, available };
  });
}

export async function createBooking(user, { roomId, date, startTime, endTime, reason }) {
  await expirePendingBookings();
  assertValidBookingRequest({ date, startTime, endTime });

  const { rows: roomRows } = await query('SELECT id, name FROM rooms WHERE id = $1', [roomId]);
  if (!roomRows[0]) {
    throw new ApiError(404, 'القاعة غير موجودة');
  }

  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    await client.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`booking:${roomId}:${date}`]
    );

    const { rows: conflicts } = await client.query(
      `
        SELECT id FROM bookings
        WHERE room_id = $1
          AND date = $2
          AND status IN ('pending', 'approved')
          AND start_time < $4
          AND end_time > $3
        LIMIT 1
      `,
      [roomId, date, startTime, endTime]
    );

    if (conflicts.length > 0) {
      throw new ApiError(409, 'هذه القاعة محجوزة بالفعل في هذا الموعد');
    }

    const { rows } = await client.query(
      `
        INSERT INTO bookings (room_id, user_id, date, start_time, end_time, reason)
        VALUES ($1, $2, $3, $4, $5, $6)
        RETURNING *
      `,
      [roomId, user.id, date, startTime, endTime, reason?.trim() || null]
    );

    await client.query('COMMIT');

    return toBooking({
      ...rows[0],
      room_name: roomRows[0].name,
      user_name: user.name,
    });
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

export async function getBookingStats(executor = { query }) {
  const { rows } = await executor.query(
    `SELECT COUNT(*)::int AS pending FROM bookings WHERE status = 'pending'`
  );
  return { pending: rows[0].pending };
}

export async function listBookings(
  user,
  { status, search, page = 1, limit = 100 } = {},
  executor = { query }
) {
  await expirePendingBookings(executor);

  const conditions = [];
  const params = [];

  if (user.role !== 'admin') {
    params.push(user.id);
    conditions.push(`b.user_id = $${params.length}`);
  }

  if (status && status !== 'all') {
    params.push(status);
    conditions.push(`b.status = $${params.length}`);
  }

  if (search && search.trim()) {
    params.push(`%${search.trim()}%`);
    const index = params.length;
    conditions.push(
      `(u.name ILIKE $${index} OR r.name ILIKE $${index} OR b.date::text ILIKE $${index})`
    );
  }

  const safeLimit = Math.min(Math.max(Number(limit) || 100, 1), 200);
  const safePage = Math.max(Number(page) || 1, 1);
  const offset = (safePage - 1) * safeLimit;

  const where = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const { rows } = await executor.query(
    `${BOOKING_SELECT} ${where} ORDER BY b.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, safeLimit, offset]
  );
  return rows.map(toBooking);
}

async function findBookingRow(bookingId) {
  const { rows } = await query(`${BOOKING_SELECT} WHERE b.id = $1`, [bookingId]);
  return rows[0] || null;
}

export async function getBooking(bookingId, user) {
  const row = await findBookingRow(bookingId);

  if (!row) {
    throw new ApiError(404, 'الحجز غير موجود');
  }

  if (user.role !== 'admin' && Number(row.user_id) !== Number(user.id)) {
    throw new ApiError(403, 'ليست لديك صلاحية لعرض هذا الحجز');
  }

  return toBooking(row);
}

async function setBookingStatus(bookingId, status, rejectReason, admin, executor = null) {
  const ownsClient = executor === null;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows: found } = await client.query(`${BOOKING_SELECT} WHERE b.id = $1`, [bookingId]);
    const row = found[0];

    if (!row) {
      throw new ApiError(404, 'الحجز غير موجود');
    }

    if (row.status !== 'pending') {
      throw new ApiError(400, 'لا يمكن تعديل حجز تمت مراجعته بالفعل');
    }

    const { rows } = await client.query(
      `
        UPDATE bookings
        SET status = $1, reject_reason = $2
        WHERE id = $3
        RETURNING *
      `,
      [status, rejectReason || null, bookingId]
    );

    await recordEvent(client, {
      action: status === 'approved' ? 'booking.approved' : 'booking.rejected',
      entityType: 'booking',
      entityId: bookingId,
      actor: admin,
      before: { status: row.status },
      after: { status },
      reason: rejectReason || null,
    });

    await createNotification(client, {
      userId: Number(row.user_id),
      text: bookingStatusNotificationText(status, row),
      link: '/student/bookings',
    });

    if (ownsClient) await client.query('COMMIT');

    return toBooking({ ...rows[0], room_name: row.room_name, user_name: row.user_name });
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}

export async function approveBooking(bookingId, admin, executor = null) {
  return setBookingStatus(bookingId, 'approved', null, admin, executor);
}

export async function rejectBooking(bookingId, rejectReason, admin, executor = null) {
  return setBookingStatus(bookingId, 'rejected', rejectReason.trim(), admin, executor);
}

export const CANCEL_REASON_BY_ROLE = {
  admin: 'أُلغي بواسطة الإدارة',
  student: 'أُلغي بواسطة الطالب',
};

export async function cancelBooking(bookingId, user, executor = null) {
  const ownsClient = executor === null;
  const client = ownsClient ? await pool.connect() : executor;

  try {
    if (ownsClient) await client.query('BEGIN');

    const { rows: found } = await client.query(`${BOOKING_SELECT} WHERE b.id = $1`, [bookingId]);
    const row = found[0];

    if (!row) {
      throw new ApiError(404, 'الحجز غير موجود');
    }

    if (user.role !== 'admin' && Number(row.user_id) !== Number(user.id)) {
      throw new ApiError(403, 'يمكنك فقط إلغاء حجوزاتك');
    }

    if (row.status === 'cancelled') {
      throw new ApiError(400, 'هذا الحجز ملغى بالفعل');
    }

    if (row.status !== 'pending' && user.role !== 'admin') {
      throw new ApiError(400, 'لا يمكن إلغاء حجز تمت مراجعته، تواصل مع الإدارة');
    }

    const cancelReason =
      user.role === 'admin' ? CANCEL_REASON_BY_ROLE.admin : CANCEL_REASON_BY_ROLE.student;

    const { rows } = await client.query(
      `
        UPDATE bookings
        SET status = 'cancelled',
            reject_reason = CASE
              WHEN reject_reason IS NULL OR reject_reason = '' THEN $2
              ELSE reject_reason || ' — ' || $2
            END
        WHERE id = $1 AND status = $3
        RETURNING *
      `,
      [bookingId, cancelReason, row.status]
    );

    if (rows.length === 0) {
      throw new ApiError(409, 'حالة الحجز تغيرت، أعد المحاولة');
    }

    await recordEvent(client, {
      action: 'booking.cancelled',
      entityType: 'booking',
      entityId: bookingId,
      actor: user,
      before: { status: row.status },
      after: { status: 'cancelled' },
      reason: rows[0].reject_reason,
    });

    if (Number(row.user_id) !== Number(user.id)) {
      await createNotification(client, {
        userId: Number(row.user_id),
        text: bookingCancelNotificationText(row),
        link: '/student/bookings',
      });
    }

    if (ownsClient) await client.query('COMMIT');

    return toBooking({ ...rows[0], room_name: row.room_name, user_name: row.user_name });
  } catch (error) {
    if (ownsClient) await client.query('ROLLBACK');
    throw error;
  } finally {
    if (ownsClient) client.release();
  }
}
