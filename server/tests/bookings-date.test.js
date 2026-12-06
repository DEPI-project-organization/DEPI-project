process.env.TZ = 'Africa/Cairo';

const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;

const {
  formatBookingDate,
  formatBookingTime,
  bookingStatusNotificationText,
  toBooking,
} = await import('../src/services/bookings.service.js');
const { pool } = await import('../src/config/database.js');

test('regression: التاريخ 2026-11-10 يظل 2026-11-10 تحت Africa/Cairo', () => {
  assert.equal(
    Intl.DateTimeFormat().resolvedOptions().timeZone,
    'Africa/Cairo',
    'يجب تشغيل الاختبار بالمنطقة الزمنية Africa/Cairo'
  );

  const localMidnight = new Date(2026, 10, 10);

  assert.equal(formatBookingDate(localMidnight), '2026-11-10');
  assert.equal(formatBookingDate('2026-11-10'), '2026-11-10');

  if (localMidnight.getTimezoneOffset() < 0) {
    assert.notEqual(
      localMidnight.toISOString().slice(0, 10),
      '2026-11-10',
      'الطريقة القديمة toISOString() كانت تُرجع يومًا خاطئًا تحت UTC+'
    );
  }
});

test('regression: تنسيق الوقت HH:MM بدون ثوانٍ', () => {
  assert.equal(formatBookingTime('08:00:00'), '08:00');
  assert.equal(formatBookingTime('10:00'), '10:00');
});

test('regression: toBooking يحفظ التاريخ والوقت كما أُدخلا', () => {
  const booking = toBooking({
    id: 1,
    room_id: 1,
    room_name: 'قاعة',
    user_id: 7,
    user_name: 'Test User',
    date: '2026-11-10',
    start_time: '08:00:00',
    end_time: '10:00:00',
    reason: 'اختبار',
    status: 'pending',
    reject_reason: null,
    created_at: new Date(),
  });

  assert.equal(booking.date, '2026-11-10');
  assert.equal(booking.startTime, '08:00');
  assert.equal(booking.endTime, '10:00');
});

test('regression: إشعار الموافقة/الرفض يعرض تاريخ الحجز الصحيح', () => {
  const row = { room_name: 'قاعة المحاضرات الكبرى', date: '2026-11-10' };

  const approvedText = bookingStatusNotificationText('approved', row);
  const rejectedText = bookingStatusNotificationText('rejected', row);

  assert.ok(approvedText.includes('2026-11-10'), approvedText);
  assert.ok(rejectedText.includes('2026-11-10'), rejectedText);
});

test('regression: حفظ وقراءة 2026-11-10 في PostgreSQL (مع تراجع)', async () => {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');

    const { rows: userRows } = await client.query(
      `
        INSERT INTO users (name, email, password_hash, role)
        VALUES ('TZ Regression User', 'tz-regression-test@local.test', 'not-a-real-hash', 'student')
        RETURNING id
      `
    );
    const testUserId = userRows[0].id;

    const { rows: roomRows } = await client.query('SELECT id FROM rooms ORDER BY id LIMIT 1');
    assert.equal(roomRows.length, 1, 'يجب أن توجد غرفة واحدة على الأقل');

    await client.query(
      `
        INSERT INTO bookings (room_id, user_id, date, start_time, end_time, reason)
        VALUES ($1, $2, '2026-11-10', '08:00', '10:00', 'tz-regression-test')
      `,
      [roomRows[0].id, testUserId]
    );

    const { rows } = await client.query(
      "SELECT * FROM bookings WHERE reason = 'tz-regression-test'"
    );

    assert.equal(rows.length, 1);
    assert.equal(rows[0].user_id, testUserId);

    const booking = toBooking({
      ...rows[0],
      room_name: 'قاعة',
      user_name: 'Test User',
    });

    assert.equal(booking.date, '2026-11-10');
    assert.equal(booking.startTime, '08:00');
    assert.equal(booking.endTime, '10:00');
    assert.ok(
      bookingStatusNotificationText('approved', { room_name: 'قاعة', date: booking.date })
        .includes('2026-11-10')
    );
  } finally {
    await client.query('ROLLBACK');
    client.release();
  }
});

test.after(async () => {
  await pool.end();
});
