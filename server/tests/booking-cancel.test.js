const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const {
  cancelBooking,
  expirePendingBookings,
  toBooking,
  bookingCancelNotificationText,
  CANCEL_REASON_BY_ROLE,
} = await import('../src/services/bookings.service.js');
const { pool } = await import('../src/config/database.js');
const ApiError = (await import('../src/utils/ApiError.js')).default;

async function createFixtures(client) {
  const suffix = randomUUID();

  const { rows: roomRows } = await client.query(
    `INSERT INTO rooms (name, capacity, features) VALUES ($1, 20, 'B-8 test room') RETURNING id`,
    [`B-8 Room ${suffix}`]
  );
  const { rows: ownerRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`B-8 Owner ${suffix}`, `b8-owner-${suffix}@test.local`]
  );
  const { rows: otherRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`B-8 Other ${suffix}`, `b8-other-${suffix}@test.local`]
  );
  const { rows: adminRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'admin') RETURNING id`,
    [`B-8 Admin ${suffix}`, `b8-admin-${suffix}@test.local`]
  );

  return {
    roomId: Number(roomRows[0].id),
    ownerId: Number(ownerRows[0].id),
    otherId: Number(otherRows[0].id),
    adminId: Number(adminRows[0].id),
  };
}

async function insertBooking(
  client,
  fx,
  { date = '2027-06-01', status = 'pending', reason = 'b8-cancel-test' } = {}
) {
  const { rows } = await client.query(
    `
      INSERT INTO bookings (room_id, user_id, date, start_time, end_time, reason, status)
      VALUES ($1, $2, $3, '08:00', '10:00', $4, $5)
      RETURNING id
    `,
    [fx.roomId, fx.ownerId, date, reason, status]
  );
  return Number(rows[0].id);
}

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await fn(client);
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
}

test('إلغاء الطالب يحوّل الحجز إلى cancelled ويحفظ السجل بالكامل (بدون DELETE)', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const id = await insertBooking(client, fx);

    const { rows: beforeRows } = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
    const booking = await cancelBooking(id, { id: fx.ownerId, role: 'student' }, client);

    assert.equal(booking.status, 'cancelled');
    assert.equal(booking.rejectReason, CANCEL_REASON_BY_ROLE.student);

    const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
    assert.equal(rows.length, 1, 'يجب ألا يُحذف سجل الحجز');

    const row = rows[0];
    assert.equal(row.status, 'cancelled');
    assert.equal(row.reject_reason, CANCEL_REASON_BY_ROLE.student);
    assert.equal(Number(row.room_id), fx.roomId);
    assert.equal(Number(row.user_id), fx.ownerId);
    assert.equal(row.reason, 'b8-cancel-test');
    assert.equal(String(row.date).slice(0, 10), '2027-06-01');
    assert.equal(String(row.start_time).slice(0, 5), '08:00');
    assert.equal(String(row.end_time).slice(0, 5), '10:00');
    assert.equal(
      new Date(row.created_at).getTime(),
      new Date(beforeRows[0].created_at).getTime(),
      'created_at يجب ألا يتغير'
    );

    const { rows: notifications } = await client.query(
      'SELECT id FROM notifications WHERE user_id = $1',
      [fx.ownerId]
    );
    assert.equal(notifications.length, 0, 'إلغاء الطالب لنفسه لا يولّد إشعاراً');
  }));

test('إلغاء مستخدم غير مالك الحجز مرفوض (403) والحجز يبقى كما هو', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const id = await insertBooking(client, fx);

    await assert.rejects(
      () => cancelBooking(id, { id: fx.otherId, role: 'student' }, client),
      (error) => error instanceof ApiError && error.statusCode === 403
    );

    const { rows } = await client.query(
      'SELECT status, reject_reason FROM bookings WHERE id = $1',
      [id]
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, 'pending');
    assert.equal(rows[0].reject_reason, null);
  }));

test('الانتقالات غير الصالحة مرفوضة: طالب يلغي معتمداً/مرفوضاً، وإلغاء مكرر', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const owner = { id: fx.ownerId, role: 'student' };

    const approvedId = await insertBooking(client, fx, { status: 'approved' });
    await assert.rejects(
      () => cancelBooking(approvedId, owner, client),
      (error) => error instanceof ApiError && error.statusCode === 400
    );

    const rejectedId = await insertBooking(client, fx, { status: 'rejected' });
    await assert.rejects(
      () => cancelBooking(rejectedId, owner, client),
      (error) => error instanceof ApiError && error.statusCode === 400
    );

    const cancelledId = await insertBooking(client, fx);
    await cancelBooking(cancelledId, owner, client);
    await assert.rejects(
      () => cancelBooking(cancelledId, owner, client),
      (error) => error instanceof ApiError && error.statusCode === 400
    );

    const { rows } = await client.query(
      `SELECT id, status FROM bookings WHERE id IN ($1, $2, $3) ORDER BY id`,
      [approvedId, rejectedId, cancelledId]
    );
    const statuses = new Map(rows.map((row) => [Number(row.id), row.status]));
    assert.equal(statuses.get(approvedId), 'approved');
    assert.equal(statuses.get(rejectedId), 'rejected');
    assert.equal(statuses.get(cancelledId), 'cancelled');
    assert.equal(rows.length, 3, 'لا يُحذف أي حجز');
  }));

test('الإدارة تلغي حجزاً معتمداً: cancelled + سبب الإدارة + إشعار للطالب والسجل محفوظ', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const id = await insertBooking(client, fx, { status: 'approved' });

    const booking = await cancelBooking(id, { id: fx.adminId, role: 'admin' }, client);
    assert.equal(booking.status, 'cancelled');
    assert.equal(booking.rejectReason, CANCEL_REASON_BY_ROLE.admin);

    const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
    assert.equal(rows.length, 1, 'يجب ألا يُحذف سجل الحجز');
    assert.equal(rows[0].status, 'cancelled');
    assert.equal(rows[0].reject_reason, CANCEL_REASON_BY_ROLE.admin);

    const { rows: notifications } = await client.query(
      'SELECT text, link FROM notifications WHERE user_id = $1',
      [fx.ownerId]
    );
    assert.equal(notifications.length, 1, 'يجب إشعار مالك الحجز عند إلغاء الإدارة');
    assert.ok(notifications[0].text.includes('تم إلغاء حجزك'));
    assert.equal(notifications[0].link, '/student/bookings');
  }));

test('إلغاء حجز مرفوض من الإدارة يحفظ سبب الرفض الأصلي', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const id = await insertBooking(client, fx, { status: 'rejected' });
    await client.query(`UPDATE bookings SET reject_reason = 'التقديم متأخر' WHERE id = $1`, [id]);

    await cancelBooking(id, { id: fx.adminId, role: 'admin' }, client);

    const { rows } = await client.query('SELECT * FROM bookings WHERE id = $1', [id]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].status, 'cancelled');
    assert.ok(
      rows[0].reject_reason.includes('التقديم متأخر'),
      'سبب الرفض الأصلي يجب ألا يُفقد'
    );
    assert.ok(rows[0].reject_reason.includes(CANCEL_REASON_BY_ROLE.admin));
  }));

test('انتهاء صلاحية الحجوزات المعلقة يغيّر الحالة فقط دون حذف', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const expiredId = await insertBooking(client, fx, { date: '2020-01-01', status: 'pending' });
    const activeId = await insertBooking(client, fx, { date: '2027-06-01', status: 'pending' });

    await expirePendingBookings(client);

    const { rows: expiredRows } = await client.query(
      'SELECT status, reject_reason FROM bookings WHERE id = $1',
      [expiredId]
    );
    assert.equal(expiredRows.length, 1, 'الحجز المنتهي يجب ألا يُحذف');
    assert.equal(expiredRows[0].status, 'rejected');
    assert.equal(expiredRows[0].reject_reason, 'انتهت صلاحية الحجز');

    const { rows: activeRows } = await client.query(
      'SELECT status FROM bookings WHERE id = $1',
      [activeId]
    );
    assert.equal(activeRows[0].status, 'pending', 'الحجز النشط لا يتأثر');
  }));

test('الحجز غير موجود يرجع 404', () =>
  withTransaction(async (client) => {
    await assert.rejects(
      () => cancelBooking(999999999, { id: 1, role: 'student' }, client),
      (error) => error instanceof ApiError && error.statusCode === 404
    );
  }));

test('toBooking ونص إشعار الإلغاء يدعمان الحالة cancelled', () => {
  const booking = toBooking({
    id: 1,
    room_id: 1,
    room_name: 'قاعة',
    user_id: 7,
    user_name: 'Test User',
    date: '2026-11-10',
    start_time: '08:00:00',
    end_time: '10:00:00',
    reason: null,
    status: 'cancelled',
    reject_reason: CANCEL_REASON_BY_ROLE.student,
    created_at: new Date(),
  });

  assert.equal(booking.status, 'cancelled');
  assert.equal(booking.rejectReason, CANCEL_REASON_BY_ROLE.student);

  const text = bookingCancelNotificationText({ room_name: 'قاعة', date: '2026-11-10' });
  assert.ok(text.includes('تم إلغاء حجزك'));
  assert.ok(text.includes('2026-11-10'));
});

test.after(async () => {
  await pool.end();
});
