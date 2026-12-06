const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const { recordEvent } = await import('../src/services/audit.service.js');
const { updateReportStatus } = await import('../src/services/reports.service.js');
const {
  approveBooking,
  rejectBooking,
  cancelBooking,
  expirePendingBookings,
  CANCEL_REASON_BY_ROLE,
} = await import('../src/services/bookings.service.js');
const {
  approveAnnouncement,
  rejectAnnouncement,
  createOfficialAnnouncement,
} = await import('../src/services/announcements.service.js');
const { pool } = await import('../src/config/database.js');
const ApiError = (await import('../src/utils/ApiError.js')).default;

async function withTransaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await fn(client);
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
  }
}

async function createFixtures(client) {
  const suffix = randomUUID();

  const { rows: adminRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'admin') RETURNING id`,
    [`B-S15 Admin ${suffix}`, `bs15-admin-${suffix}@test.local`]
  );
  const { rows: studentRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`B-S15 Student ${suffix}`, `bs15-student-${suffix}@test.local`]
  );
  const { rows: roomRows } = await client.query(
    `INSERT INTO rooms (name, capacity, features) VALUES ($1, 20, 'B-S15 test room') RETURNING id`,
    [`B-S15 Room ${suffix}`]
  );

  return {
    suffix,
    adminId: Number(adminRows[0].id),
    adminName: `B-S15 Admin ${suffix}`,
    adminEmail: `bs15-admin-${suffix}@test.local`,
    studentId: Number(studentRows[0].id),
    studentName: `B-S15 Student ${suffix}`,
    studentEmail: `bs15-student-${suffix}@test.local`,
    roomId: Number(roomRows[0].id),
  };
}

function adminActor(fx) {
  return { id: fx.adminId, role: 'admin', name: fx.adminName, email: fx.adminEmail };
}

function studentActor(fx) {
  return { id: fx.studentId, role: 'student', name: fx.studentName, email: fx.studentEmail };
}

async function insertReport(client, fx, { status = 'new' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO reports (user_id, type, location, description, image_url, status)
      VALUES ($1, 'electricity', $2, 'B-S15 report', NULL, $3)
      RETURNING id
    `,
    [fx.studentId, `B-S15 Location ${fx.suffix}`, status]
  );
  return Number(rows[0].id);
}

async function insertBooking(client, fx, { date = '2099-06-01', status = 'pending' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO bookings (room_id, user_id, date, start_time, end_time, reason, status)
      VALUES ($1, $2, $3, '08:00', '10:00', 'bs15-audit-test', $4)
      RETURNING id
    `,
    [fx.roomId, fx.studentId, date, status]
  );
  return Number(rows[0].id);
}

async function insertAnnouncement(client, fx, { status = 'pending' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO announcements (user_id, kind, title, body, contact, status)
      VALUES ($1, 'event', $2, 'B-S15 announcement body', NULL, $3)
      RETURNING id
    `,
    [fx.studentId, `B-S15 Title ${fx.suffix}`, status]
  );
  return Number(rows[0].id);
}

async function fetchEvents(client, entityType, entityId) {
  const { rows } = await client.query(
    `
      SELECT id, occurred_at, actor_id, actor_label, actor_role, action,
             entity_type, entity_id, before_state, after_state, reason
      FROM audit_events
      WHERE entity_type = $1 AND entity_id = $2
      ORDER BY id
    `,
    [entityType, entityId]
  );
  return rows;
}

function validEvent(overrides = {}) {
  return {
    action: 'booking.cancelled',
    entityType: 'booking',
    entityId: 1,
    actor: { id: 7, role: 'admin', name: 'Test Admin', email: 'admin@test.local' },
    before: { status: 'pending' },
    after: { status: 'cancelled' },
    reason: 'test reason',
    ...overrides,
  };
}

test('recordEvent يدخل حدثاً كاملاً بجميع الحقول', () =>
  withTransaction(async (client) => {
    const event = await recordEvent(client, validEvent());

    assert.ok(Number.isInteger(event.id));
    assert.ok(event.occurredAt instanceof Date, 'occurred_at يجب أن يكون زمناً من قاعدة البيانات');

    const { rows } = await client.query('SELECT * FROM audit_events WHERE id = $1', [event.id]);
    assert.equal(rows.length, 1);

    const row = rows[0];
    assert.equal(Number(row.actor_id), 7);
    assert.equal(row.actor_label, 'Test Admin <admin@test.local>');
    assert.equal(row.actor_role, 'admin');
    assert.equal(row.action, 'booking.cancelled');
    assert.equal(row.entity_type, 'booking');
    assert.equal(Number(row.entity_id), 1);
    assert.deepEqual(row.before_state, { status: 'pending' });
    assert.deepEqual(row.after_state, { status: 'cancelled' });
    assert.equal(row.reason, 'test reason');
    assert.ok(row.occurred_at instanceof Date);
  }));

test('recordEvent يخزن القيم حرفياً عبر معاملات معلمّة (عدم تنفيذ SQL)', () =>
  withTransaction(async (client) => {
    const payload = `'; DROP TABLE audit_events; --`;

    await recordEvent(client, validEvent({ reason: payload }));

    // يستهدف الحدث الذي أنشأه هذا الاختبار نفسه (الأحدث id تنازلياً)
    // بدل الاعتماد على صف booking/1 الأول، لأن الجدول قد يحتوي أحداثاً
    // مُ committing خارجية سابقة لا يمكن حذفها (audit_events غير قابل للتعديل).
    const { rows } = await client.query(
      `SELECT reason FROM audit_events WHERE entity_type = 'booking' AND entity_id = 1
       ORDER BY id DESC
       LIMIT 1`
    );
    assert.equal(rows[0].reason, payload, 'يجب تخزين القيمة كما هي دون تنفيذها');

    const { rows: stillThere } = await client.query(
      `SELECT COUNT(*)::int AS n FROM information_schema.tables WHERE table_name = 'audit_events'`
    );
    assert.equal(stillThere[0].n, 1, 'الجدول يجب أن يبقى موجوداً');
  }));

test('recordEvent يرفض الحقول المفقودة أو غير الصالحة', () =>
  withTransaction(async (client) => {
    // خط الأساس قبل محاولات الإدخال: الجدول قد يحتوي أحداثاً مُ committing
    // خارجية سابقة لـ booking/1 (لا يمكن حذفها — audit_events غير قابل
    // للتعديل)، لذا يُقارن العدد قبل/بعد بدل افتراض صفري.
    const { rows: baselineRows } = await client.query(
      `SELECT COUNT(*)::int AS n FROM audit_events WHERE entity_type = 'booking' AND entity_id = 1`
    );
    const baselineCount = baselineRows[0].n;

    await assert.rejects(
      () => recordEvent(client, validEvent({ action: 'hacked.action' })),
      /action must be one of/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ entityType: 'user' })),
      /entity_type/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ entityId: 'abc' })),
      /entity_id/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ actor: undefined })),
      /actor is required/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ actor: { id: 1, role: 'root' } })),
      /actor_role/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ actor: { role: 'admin' } })),
      /actor id/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ actor: { id: 5, role: 'system' } })),
      /system actor/
    );
    await assert.rejects(
      () => recordEvent(client, validEvent({ before: [1, 2] })),
      /before_state/
    );
    await assert.rejects(() => recordEvent(client, null), /event object/);
    await assert.rejects(
      () => recordEvent({ query: null }, validEvent()),
      /executor/
    );

    // يُقارن بعدد ما قبل المحاولات: أي زيادة تعني أن أحد المرفوضات أُدخل فعلاً.
    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS n FROM audit_events WHERE entity_type = 'booking' AND entity_id = 1`
    );
    assert.equal(
      rows[0].n,
      baselineCount,
      'لا يُدخل أي حدث عند فشل التحقق'
    );
  }));

test('recordEvent يُصرّح بأخطاء قاعدة البيانات دون ابتلاعها', async () => {
  const failingExecutor = {
    query: async () => {
      throw new Error('connection lost');
    },
  };

  await assert.rejects(
    () => recordEvent(failingExecutor, validEvent()),
    (error) => error.message === 'connection lost'
  );
});

test('تغيير حالة البلاغ يسجل حدثاً واحداً بهوية المسؤول وحالتي قبل/بعد وسبب الرفض', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const reportId = await insertReport(client, fx, { status: 'new' });

    await updateReportStatus(
      reportId,
      { status: 'rejected', rejectReason: 'البلاغ غير صحيح' },
      adminActor(fx),
      client
    );

    const events = await fetchEvents(client, 'report', reportId);
    assert.equal(events.length, 1, 'حدث تدقيق واحد بالضبط');

    const event = events[0];
    assert.equal(event.action, 'report.status_changed');
    assert.equal(event.actor_role, 'admin');
    assert.equal(Number(event.actor_id), fx.adminId);
    assert.ok(event.actor_label.includes(fx.adminName));
    assert.ok(event.actor_label.includes(fx.adminEmail));
    assert.deepEqual(event.before_state, { status: 'new' });
    assert.deepEqual(event.after_state, { status: 'rejected' });
    assert.equal(event.reason, 'البلاغ غير صحيح');

    const { rows } = await client.query('SELECT status, reject_reason FROM reports WHERE id = $1', [
      reportId,
    ]);
    assert.equal(rows[0].status, 'rejected');
    assert.equal(rows[0].reject_reason, 'البلاغ غير صحيح');
  }));

test('تغيير حالة البلاغ دون رفض يسجل الحدث مع reason فارغ', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const reportId = await insertReport(client, fx, { status: 'new' });

    await updateReportStatus(reportId, { status: 'in_progress' }, adminActor(fx), client);

    const events = await fetchEvents(client, 'report', reportId);
    assert.equal(events.length, 1);
    assert.equal(events[0].reason, null);
    assert.deepEqual(events[0].before_state, { status: 'new' });
    assert.deepEqual(events[0].after_state, { status: 'in_progress' });
  }));

test('الانتقالات المتتالية للبلاغ تنتج أحداثاً تاريخية منفصلة', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const reportId = await insertReport(client, fx, { status: 'new' });

    await updateReportStatus(reportId, { status: 'in_progress' }, adminActor(fx), client);
    await updateReportStatus(reportId, { status: 'done' }, adminActor(fx), client);

    const events = await fetchEvents(client, 'report', reportId);
    assert.equal(events.length, 2, 'حدث لكل انتقال');

    assert.deepEqual(events[0].before_state, { status: 'new' });
    assert.deepEqual(events[0].after_state, { status: 'in_progress' });
    assert.deepEqual(events[1].before_state, { status: 'in_progress' });
    assert.deepEqual(events[1].after_state, { status: 'done' });
    assert.ok(Number(events[1].id) > Number(events[0].id), 'الأحداث مرتبة زمنياً');
  }));

test('موافقة الإدارة على الحجز تسجل حدثاً واحداً مع الإشعار المحفوظ', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'pending' });

    await approveBooking(bookingId, adminActor(fx), client);

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 1, 'حدث واحد بالضبط');
    assert.equal(events[0].action, 'booking.approved');
    assert.equal(events[0].actor_role, 'admin');
    assert.equal(Number(events[0].actor_id), fx.adminId);
    assert.deepEqual(events[0].before_state, { status: 'pending' });
    assert.deepEqual(events[0].after_state, { status: 'approved' });
    assert.equal(events[0].reason, null);

    const { rows: notifications } = await client.query(
      'SELECT text FROM notifications WHERE user_id = $1',
      [fx.studentId]
    );
    assert.equal(notifications.length, 1, 'سلوك الإشعار الحالي يجب أن يبقى كما هو');
    assert.ok(notifications[0].text.includes('حجزك'));
  }));

test('رفض الإدارة للحجز يسجل الحدث مع سبب الرفض', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'pending' });

    await rejectBooking(bookingId, 'القاعة غير متاحة', adminActor(fx), client);

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'booking.rejected');
    assert.equal(Number(events[0].actor_id), fx.adminId);
    assert.deepEqual(events[0].before_state, { status: 'pending' });
    assert.deepEqual(events[0].after_state, { status: 'rejected' });
    assert.equal(events[0].reason, 'القاعة غير متاحة');
  }));

test('إلغاء الإدارة للحجز يسجل مدير المسؤول الفعلي لا وصفاً عاماً', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'approved' });

    await cancelBooking(bookingId, adminActor(fx), client);

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'booking.cancelled');
    assert.equal(events[0].actor_role, 'admin');
    assert.equal(Number(events[0].actor_id), fx.adminId, 'الهوية الفعلية مسجلة');
    assert.ok(events[0].actor_label.includes(fx.adminName));
    assert.deepEqual(events[0].before_state, { status: 'approved' });
    assert.deepEqual(events[0].after_state, { status: 'cancelled' });
    assert.ok(events[0].reason.includes(CANCEL_REASON_BY_ROLE.admin));

    const { rows } = await client.query('SELECT reject_reason FROM bookings WHERE id = $1', [
      bookingId,
    ]);
    assert.ok(rows[0].reject_reason.includes(CANCEL_REASON_BY_ROLE.admin));
  }));

test('إلغاء الطالب لحجزه يسجل هوية الطالب الفعلية', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'pending' });

    await cancelBooking(bookingId, studentActor(fx), client);

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'booking.cancelled');
    assert.equal(events[0].actor_role, 'student');
    assert.equal(Number(events[0].actor_id), fx.studentId);
    assert.ok(events[0].actor_label.includes(fx.studentName));
    assert.ok(events[0].reason.includes(CANCEL_REASON_BY_ROLE.student));
  }));

test('انتهاء الصلاحية يسجل حدثاً بنظام actor صريح', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const expiredId = await insertBooking(client, fx, { date: '2020-01-01', status: 'pending' });
    const activeId = await insertBooking(client, fx, { date: '2099-06-01', status: 'pending' });

    await expirePendingBookings(client);

    const expiredEvents = await fetchEvents(client, 'booking', expiredId);
    assert.equal(expiredEvents.length, 1, 'حدث واحد للحجز المنتهي');

    const event = expiredEvents[0];
    assert.equal(event.action, 'booking.expired');
    assert.equal(event.actor_role, 'system');
    assert.equal(event.actor_id, null, 'لا يوجد معرف مستخدم مفبرك للنظام');
    assert.equal(event.actor_label, 'System');
    assert.deepEqual(event.before_state, { status: 'pending' });
    assert.deepEqual(event.after_state, { status: 'rejected' });
    assert.equal(event.reason, 'انتهت صلاحية الحجز');

    const activeEvents = await fetchEvents(client, 'booking', activeId);
    assert.equal(activeEvents.length, 0, 'لا حدث للحجز غير المنتهي');

    const { rows } = await client.query('SELECT status FROM bookings WHERE id = $1', [expiredId]);
    assert.equal(rows[0].status, 'rejected');
  }));

test('كل حجز منتهٍ ينتج حدثاً مستقلاً واحداً (عدم تكرار)', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const first = await insertBooking(client, fx, { date: '2020-01-01', status: 'pending' });
    const second = await insertBooking(client, fx, { date: '2020-02-01', status: 'pending' });
    const alreadyRejected = await insertBooking(client, fx, { date: '2020-03-01', status: 'rejected' });

    await expirePendingBookings(client);
    await expirePendingBookings(client);

    const firstEvents = await fetchEvents(client, 'booking', first);
    const secondEvents = await fetchEvents(client, 'booking', second);
    const rejectedEvents = await fetchEvents(client, 'booking', alreadyRejected);

    assert.equal(firstEvents.length, 1, 'حدث واحد للحجز الأول');
    assert.equal(secondEvents.length, 1, 'حدث واحد للحجز الثاني');
    assert.equal(rejectedEvents.length, 0, 'لا حدث لحجز كان مرفوضاً أصلاً');
  }));

test('موافقة الإدارة على الإعلان تسجل الحدث', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const announcementId = await insertAnnouncement(client, fx, { status: 'pending' });

    await approveAnnouncement(announcementId, adminActor(fx), client);

    const events = await fetchEvents(client, 'announcement', announcementId);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'announcement.approved');
    assert.equal(events[0].actor_role, 'admin');
    assert.equal(Number(events[0].actor_id), fx.adminId);
    assert.ok(events[0].actor_label.includes(fx.adminEmail));
    assert.deepEqual(events[0].before_state, { status: 'pending' });
    assert.deepEqual(events[0].after_state, { status: 'approved' });
    assert.equal(events[0].reason, null);

    const { rows: notifications } = await client.query(
      'SELECT text FROM notifications WHERE user_id = $1',
      [fx.studentId]
    );
    assert.equal(notifications.length, 1, 'إشعار الموافقة المحفوظ يبقى كما هو');
    assert.ok(notifications[0].text.includes('تمت الموافقة على إعلانك'));
  }));

test('رفض الإدارة للإعلان يسجل الحدث مع السبب', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const announcementId = await insertAnnouncement(client, fx, { status: 'pending' });

    await rejectAnnouncement(announcementId, 'محتوى غير مناسب', adminActor(fx), client);

    const events = await fetchEvents(client, 'announcement', announcementId);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'announcement.rejected');
    assert.equal(Number(events[0].actor_id), fx.adminId);
    assert.deepEqual(events[0].before_state, { status: 'pending' });
    assert.deepEqual(events[0].after_state, { status: 'rejected' });
    assert.equal(events[0].reason, 'محتوى غير مناسب');
  }));

test('إنشاء الإعلان الرسمي يسجل الحدث بأقل معلومات ممكنة', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);

    const announcement = await createOfficialAnnouncement(
      adminActor(fx),
      { kind: 'event', title: 'فعالية اختبار', body: 'نص الفعالية', contact: null },
      client
    );

    const events = await fetchEvents(client, 'announcement', announcement.id);
    assert.equal(events.length, 1);
    assert.equal(events[0].action, 'announcement.official_created');
    assert.equal(events[0].actor_role, 'admin');
    assert.equal(Number(events[0].actor_id), fx.adminId);
    assert.equal(Number(events[0].entity_id), announcement.id);
    assert.equal(events[0].before_state, null, 'لا توجد حالة قبلية للإنشاء');
    assert.deepEqual(events[0].after_state, { status: 'approved', kind: 'event' });
    assert.equal(events[0].reason, null);
    assert.equal(
      JSON.stringify(events[0].after_state).includes('نص الفعالية'),
      false,
      'لا يُخزَّن محتوى الإعلان كاملاً'
    );
  }));

test('Fail-Closed: فشل إدخال التدقيق يمنع بقاء أي أثر للعملية', async () => {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'pending' });

    const poisonedExecutor = {
      query: (text, params) => {
        if (typeof text === 'string' && text.includes('INSERT INTO audit_events')) {
          return Promise.reject(new Error('audit insert failed'));
        }
        return client.query(text, params);
      },
      release: () => {},
    };

    await assert.rejects(
      () => cancelBooking(bookingId, adminActor(fx), poisonedExecutor),
      /audit insert failed/,
      'خطأ التدقيق يجب أن ينتشر ولا يُبتلع'
    );

    // محاكاة مسار المالك لل المعاملة (cancelBooking بدون executor): أي فشل يؤدي إلى ROLLBACK
    await client.query('ROLLBACK');

    const { rows: auditRows } = await client.query(
      `SELECT COUNT(*)::int AS n FROM audit_events WHERE entity_type = 'booking' AND entity_id = $1`,
      [bookingId]
    );
    assert.equal(auditRows[0].n, 0, 'لا حدث تدقيق يبقى بعد الفشل');

    const { rows: bookingRows } = await client.query(
      `SELECT COUNT(*)::int AS n FROM bookings WHERE id = $1`,
      [bookingId]
    );
    assert.equal(bookingRows[0].n, 0, 'لا تغيير في الحجز يُثبَّت بعد الفشل');
  } finally {
    await client.query('ROLLBACK').catch(() => {});
    client.release();
  }
});

test('Fail-Closed: فشل العملية الأساسية يترك سجلاً تدقيقياً واحداً صفرياً', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'approved' });

    await assert.rejects(
      () => approveBooking(bookingId, adminActor(fx), client),
      (error) => error instanceof ApiError && error.statusCode === 400
    );

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 0, 'لا حدث تدقيق عند فشل العملية الأساسية');
  }));

test('Fail-Closed: التغيير والتدقيق داخل نفس المعاملة', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);
    const bookingId = await insertBooking(client, fx, { status: 'pending' });

    await approveBooking(bookingId, adminActor(fx), client);

    // كلا المؤشرين يعملان على نفس الاتصال المفتوح: لو كان التدقيق على اتصال منفصل
    // لكان غير مرئي داخل هذه المعاملة (غير مُ committing).
    const { rows: bookingRows } = await client.query('SELECT status FROM bookings WHERE id = $1', [
      bookingId,
    ]);
    assert.equal(bookingRows[0].status, 'approved');

    const events = await fetchEvents(client, 'booking', bookingId);
    assert.equal(events.length, 1, 'حدث التدقيق مرئي في نفس المعاملة المفتوحة');
  }));

test('التحديث على audit_events مرفوض (سجل غير قابل للتعديل)', () =>
  withTransaction(async (client) => {
    const event = await recordEvent(client, validEvent());

    await assert.rejects(
      () => client.query('UPDATE audit_events SET reason = $1 WHERE id = $2', ['tampered', event.id]),
      (error) => /immutable/.test(error.message)
    );
  }));

test('الحذف من audit_events مرفوض (سجل غير قابل للحذف)', () =>
  withTransaction(async (client) => {
    const event = await recordEvent(client, validEvent());

    await assert.rejects(
      () => client.query('DELETE FROM audit_events WHERE id = $1', [event.id]),
      (error) => /immutable/.test(error.message)
    );
  }));

test.after(async () => {
  await pool.end();
});
