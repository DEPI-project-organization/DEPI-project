const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const {
  listReports,
  getReport,
  listComments,
  getReportStats,
} = await import('../src/services/reports.service.js');
const { getBookingStats } = await import('../src/services/bookings.service.js');
const { getAnnouncementStats } = await import('../src/services/announcements.service.js');
const { pool } = await import('../src/config/database.js');
const ApiError = (await import('../src/utils/ApiError.js')).default;

function makeExecutor(client) {
  const calls = [];
  return {
    calls,
    executor: {
      query(text, params) {
        calls.push({ sql: String(text), params });
        return client.query(text, params);
      },
    },
  };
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

async function createStudent(client) {
  const suffix = randomUUID();
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`S4 Student ${suffix}`, `s4-student-${suffix}@test.local`]
  );
  return Number(rows[0].id);
}

async function createAdmin(client) {
  const suffix = randomUUID();
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'admin') RETURNING id`,
    [`S4 Admin ${suffix}`, `s4-admin-${suffix}@test.local`]
  );
  return Number(rows[0].id);
}

async function insertReport(client, userId, { minutesAgo = 0, status = 'new', location = 'قاعة' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO reports (user_id, type, location, description, image_url, status, created_at)
      VALUES ($1, 'electricity', $2, 'وصف البلاغ', NULL, $3, now() - make_interval(mins => $4))
      RETURNING id
    `,
    [userId, location, status, minutesAgo]
  );
  return Number(rows[0].id);
}

async function insertComment(client, reportId, userId, { text, minutesAgo }) {
  const { rows } = await client.query(
    `
      INSERT INTO report_comments (report_id, user_id, text, created_at)
      VALUES ($1, $2, $3, now() - make_interval(mins => $4))
      RETURNING id
    `,
    [reportId, userId, text, minutesAgo]
  );
  return Number(rows[0].id);
}

test('S-4: listReports يدعم pagination صحيح مع total عبر استعلامين فقط', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    for (let i = 0; i < 5; i += 1) {
      await insertReport(client, studentId, { minutesAgo: i });
    }

    const student = { id: studentId, role: 'student' };
    const { calls, executor } = makeExecutor(client);

    const page1 = await listReports(student, { page: 1, limit: 2 }, executor);
    assert.equal(page1.total, 5);
    assert.equal(page1.reports.length, 2);

    const page2 = await listReports(student, { page: 2, limit: 2 }, executor);
    assert.equal(page2.total, 5);
    assert.equal(page2.reports.length, 2);

    const page3 = await listReports(student, { page: 3, limit: 2 }, executor);
    assert.equal(page3.total, 5);
    assert.equal(page3.reports.length, 1);

    const ids = [...page1.reports, ...page2.reports, ...page3.reports].map((r) => r.id);
    assert.equal(new Set(ids).size, 5, 'الصفحات لا تتداخل ولا تفقد بلاغات');

    assert.equal(calls.length, 6, 'كل استدعاء = استعلاماان (صفحة + COUNT)');
  }));

test('S-4: listReports ثابت العدد — لا يوجد N+1 بغض النظر عن عدد البلاغات', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    for (let i = 0; i < 5; i += 1) {
      await insertReport(client, studentId, { minutesAgo: i });
    }

    const { calls, executor } = makeExecutor(client);
    await listReports({ id: studentId, role: 'student' }, { limit: 10 }, executor);

    assert.equal(calls.length, 2, 'استعلامان فقط: الصفحة + COUNT');

    const perReportFetches = calls.filter((call) => /WHERE r\.id =/.test(call.sql));
    assert.equal(perReportFetches.length, 0, 'لا استعلام لكل بلاغ على حدة');

    const countCalls = calls.filter((call) => /COUNT\(/.test(call.sql));
    assert.equal(countCalls.length, 1);

    const pageCalls = calls.filter((call) => /LIMIT \$/.test(call.sql));
    assert.equal(pageCalls.length, 1, 'استعلام الصفحة يستخدم LIMIT في قاعدة البيانات');
  }));

test('S-4/S-5: حد limit مفروض على مستوى قاعدة البيانات (bounded retrieval)', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    await insertReport(client, studentId, { minutesAgo: 0 });

    const { calls, executor } = makeExecutor(client);
    const result = await listReports(
      { id: studentId, role: 'student' },
      { limit: 9999 },
      executor
    );
    assert.ok(result.reports.length <= 200);

    const pageCall = calls.find((call) => /LIMIT \$/.test(call.sql));
    assert.ok(pageCall, 'يجب أن يستخدم استعلام الصفحة LIMIT');
    assert.ok(pageCall.params.includes(200), 'limit=9999 يُحد إلى 200 على مستوى SQL');
  }));

test('S-4: getReport استعلام واحد مع JOIN للتقييم ورد متوافق', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    const reportId = await insertReport(client, studentId, { status: 'done', minutesAgo: 0 });
    await client.query(
      `INSERT INTO report_ratings (report_id, user_id, stars, comment) VALUES ($1, $2, 4, 'جيد')`,
      [reportId, studentId]
    );
    const unratedId = await insertReport(client, studentId, { status: 'new', minutesAgo: 1 });

    const { calls, executor } = makeExecutor(client);
    const report = await getReport(reportId, { id: studentId, role: 'student' }, executor);

    assert.equal(calls.length, 1, 'getReport = استعلام واحد');
    assert.ok(
      calls[0].sql.includes('LEFT JOIN report_ratings'),
      'التقييم يُجلب عبر JOIN وليس استعلاماً منفصلاً'
    );
    assert.deepEqual(report.rating, { stars: 4, comment: 'جيد' });

    for (const key of [
      'id',
      'userId',
      'studentName',
      'type',
      'location',
      'description',
      'imageUrl',
      'status',
      'rejectReason',
      'createdAt',
      'rating',
    ]) {
      assert.ok(key in report, `الحقل ${key} مفقود من الاستجابة`);
    }

    const unrated = await getReport(unratedId, { id: studentId, role: 'student' }, executor);
    assert.equal(unrated.rating, null);
  }));

test('S-4: listComments استعلام واحد + الصلاحيات محفوظة (403/404)', () =>
  withTransaction(async (client) => {
    const owner = await createStudent(client);
    const other = await createStudent(client);
    const admin = await createAdmin(client);
    const reportId = await insertReport(client, owner, { minutesAgo: 0 });
    const emptyReportId = await insertReport(client, owner, { minutesAgo: 1 });

    await insertComment(client, reportId, owner, { text: 'الأقدم', minutesAgo: 10 });
    await insertComment(client, reportId, admin, { text: 'الأحدث', minutesAgo: 5 });

    const { calls, executor } = makeExecutor(client);

    const comments = await listComments(reportId, { id: owner, role: 'student' }, executor);
    assert.equal(calls.length, 1, 'listComments = استعلام واحد');
    assert.ok(
      calls[0].sql.includes('LEFT JOIN report_comments'),
      'الصلاحيات والتعليقات في استعلام واحد'
    );
    assert.equal(comments.length, 2);
    assert.equal(comments[0].text, 'الأحدث', 'الأحدث أولاً (created_at DESC)');
    assert.equal(comments[1].text, 'الأقدم');
    assert.equal(comments[0].isAdmin, true);
    assert.equal(comments[1].isAdmin, false);
    for (const key of ['id', 'userId', 'userName', 'userRole', 'isAdmin', 'text', 'createdAt']) {
      assert.ok(key in comments[0], `الحقل ${key} مفقود`);
    }

    const empty = await listComments(emptyReportId, { id: owner, role: 'student' }, executor);
    assert.deepEqual(empty, [], 'بلاغ بلا تعليقات يعيد مصفوفة فارغة');

    await assert.rejects(
      () => listComments(reportId, { id: other, role: 'student' }, executor),
      (error) => error instanceof ApiError && error.statusCode === 403
    );

    const asAdmin = await listComments(reportId, { id: admin, role: 'admin' }, executor);
    assert.equal(asAdmin.length, 2, 'الإدارة ترى التعليقات');

    await assert.rejects(
      () => listComments(999999999, { id: owner, role: 'student' }, executor),
      (error) => error instanceof ApiError && error.statusCode === 404
    );
  }));

test('S-5: getReportStats دقيق ويطابق عد قاعدة البيانات', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    await insertReport(client, studentId, { status: 'new', minutesAgo: 0 });
    await insertReport(client, studentId, { status: 'new', minutesAgo: 1 });
    await insertReport(client, studentId, { status: 'in_progress', minutesAgo: 2 });
    await insertReport(client, studentId, { status: 'done', minutesAgo: 3 });

    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS total,
              COUNT(*) FILTER (WHERE status = 'new')::int AS new_count
       FROM reports`
    );

    const { executor } = makeExecutor(client);
    const stats = await getReportStats(executor);
    assert.equal(stats.total, rows[0].total, 'total يجب أن يطابق COUNT في قاعدة البيانات');
    assert.equal(stats.newCount, rows[0].new_count, 'newCount يجب أن يطابق COUNT في قاعدة البيانات');
    assert.ok(stats.total >= 4);
  }));

test('S-5: getBookingStats يعد الحجوزات المعلقة فقط عبر استعلام تجميعي واحد', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    const suffix = randomUUID();
    const { rows: roomRows } = await client.query(
      `INSERT INTO rooms (name, capacity, features) VALUES ($1, 20, 'test') RETURNING id`,
      [`S5 Room ${suffix}`]
    );
    const roomId = Number(roomRows[0].id);

    for (const status of ['pending', 'pending', 'approved']) {
      await client.query(
        `
          INSERT INTO bookings (room_id, user_id, date, start_time, end_time, status)
          VALUES ($1, $2, '2027-06-01', '08:00', '10:00', $3)
        `,
        [roomId, studentId, status]
      );
    }

    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS pending FROM bookings WHERE status = 'pending'`
    );

    const { calls, executor } = makeExecutor(client);
    const stats = await getBookingStats(executor);
    assert.equal(calls.length, 1, 'استعلام واحد فقط');
    assert.ok(calls[0].sql.includes('COUNT('), 'استعلام تجميعي وليس تحميل صفوف');
    assert.ok(!/SELECT \*/.test(calls[0].sql), 'لا يجلب سجلات كاملة');
    assert.equal(stats.pending, rows[0].pending, 'العدد يجب أن يطابق قاعدة البيانات');
    assert.ok(stats.pending >= 2);
  }));

test('S-5: getAnnouncementStats يعد الإعلانات المعلقة فقط عبر استعلام واحد', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    for (const status of ['pending', 'pending', 'pending', 'approved']) {
      await client.query(
        `
          INSERT INTO announcements (user_id, kind, title, body, status)
          VALUES ($1, 'event', 'عنوان', 'نص الإعلان', $2)
        `,
        [studentId, status]
      );
    }

    const { rows } = await client.query(
      `SELECT COUNT(*)::int AS pending FROM announcements WHERE status = 'pending'`
    );

    const { calls, executor } = makeExecutor(client);
    const stats = await getAnnouncementStats(executor);
    assert.equal(calls.length, 1, 'استعلام واحد فقط');
    assert.ok(calls[0].sql.includes('COUNT('));
    assert.equal(stats.pending, rows[0].pending, 'العدد يجب أن يطابق قاعدة البيانات');
    assert.ok(stats.pending >= 3);
  }));

test('S-4: الصلاحيات محفوظة — الطالب يرى بلاغاته فقط والإدارة يرى الكل', () =>
  withTransaction(async (client) => {
    const studentA = await createStudent(client);
    const studentB = await createStudent(client);
    const admin = await createAdmin(client);

    for (let i = 0; i < 3; i += 1) {
      await insertReport(client, studentA, { minutesAgo: i });
    }
    await insertReport(client, studentB, { minutesAgo: 0 });

    const { executor } = makeExecutor(client);

    const mine = await listReports({ id: studentA, role: 'student' }, { limit: 100 }, executor);
    assert.equal(mine.total, 3, 'الطالب يرى بلاغاته فقط');
    assert.ok(mine.reports.every((report) => report.userId === studentA));

    const asAdmin = await listReports({ id: admin, role: 'admin' }, { limit: 100 }, executor);
    const { rows } = await client.query('SELECT COUNT(*)::int AS total FROM reports');
    assert.equal(asAdmin.total, rows[0].total, 'الإدارة ترى كل البلاغات');
    assert.ok(asAdmin.total >= 4);

    const secretReportId = await insertReport(client, studentB, { minutesAgo: 5 });
    await assert.rejects(
      () => getReport(secretReportId, { id: studentA, role: 'student' }, executor),
      (error) => error instanceof ApiError && error.statusCode === 403
    );
  }));

test.after(async () => {
  await pool.end();
});
