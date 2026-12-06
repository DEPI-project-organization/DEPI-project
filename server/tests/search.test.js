const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const { listReports } = await import('../src/services/reports.service.js');
const { listBookings } = await import('../src/services/bookings.service.js');
const { listReview } = await import('../src/services/announcements.service.js');
const { pool } = await import('../src/config/database.js');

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

function makeToken() {
  return randomUUID().slice(0, 8);
}

async function createUser(client, role, name) {
  const suffix = randomUUID();
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id`,
    [name, `search-${role}-${suffix}@test.local`, role]
  );
  return Number(rows[0].id);
}

async function insertReport(client, userId, { location, description, status = 'new' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO reports (user_id, type, location, description, image_url, status)
      VALUES ($1, 'electricity', $2, $3, NULL, $4)
      RETURNING id
    `,
    [userId, location, description, status]
  );
  return Number(rows[0].id);
}

async function createRoom(client, name) {
  const suffix = randomUUID();
  const { rows } = await client.query(
    `INSERT INTO rooms (name, capacity, features) VALUES ($1, 20, 'test') RETURNING id`,
    [`${name} ${suffix}`]
  );
  return { id: Number(rows[0].id), name: rows[0].name };
}

async function insertBooking(client, roomId, userId, { date, status } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO bookings (room_id, user_id, date, start_time, end_time, status)
      VALUES ($1, $2, $3, '08:00', '10:00', $4)
      RETURNING id
    `,
    [roomId, userId, date, status]
  );
  return Number(rows[0].id);
}

async function insertAnnouncement(client, userId, { title, body, status = 'pending' } = {}) {
  const { rows } = await client.query(
    `
      INSERT INTO announcements (user_id, kind, title, body, status)
      VALUES ($1, 'event', $2, $3, $4)
      RETURNING id
    `,
    [userId, title, body, status]
  );
  return Number(rows[0].id);
}

test('A-29: بحث البلاغات بالاسم والموقع والوصف مع COUNT متوافق', () =>
  withTransaction(async (client) => {
    const token = makeToken();
    const ahmed = await createUser(client, 'student', `باحث ${token} أحمد`);
    const sara = await createUser(client, 'student', `باحث ${token} سارة`);
    const admin = await createUser(client, 'admin', 'مدير النظام');

    await insertReport(client, ahmed, {
      location: `معمل ${token} الفيزياء`,
      description: `لمبة مكسورة ${token}`,
      status: 'done',
    });
    await insertReport(client, sara, {
      location: `قاعة ${token} المحاضرات`,
      description: `تكييف تالف ${token}`,
      status: 'new',
    });

    const { calls, executor } = makeExecutor(client);

    const byName = await listReports(
      { id: admin, role: 'admin' },
      { search: `باحث ${token}` },
      executor
    );
    assert.equal(byName.total, 2, 'البحث بالاسم يطابق بلاغات الطلاب المعنيين');
    assert.ok(byName.reports.every((report) => report.studentName.includes(token)));

    const byLocation = await listReports(
      { id: admin, role: 'admin' },
      { search: `معمل ${token}` },
      executor
    );
    assert.equal(byLocation.total, 1);
    assert.match(byLocation.reports[0].location, new RegExp(`معمل ${token}`));

    const byDescription = await listReports(
      { id: admin, role: 'admin' },
      { search: `تكييف تالف ${token}` },
      executor
    );
    assert.equal(byDescription.total, 1);
    assert.equal(byDescription.reports[0].studentName, `باحث ${token} سارة`);

    const searchCall = calls.find((call) => /ILIKE/.test(call.sql));
    assert.ok(searchCall, 'البحث يتم عبر ILIKE معامل وليس نص مدمج');
    assert.ok(
      searchCall.params.includes(`%باحث ${token}%`),
      'قيمة البحث تُمرر كمعامل parameterized'
    );

    const countCalls = calls.filter((call) => /COUNT\(/.test(call.sql));
    assert.equal(countCalls.length, 3, 'كل بحث يستخدم استعلام COUNT متوافق');
    for (const call of countCalls) {
      assert.ok(
        call.sql.includes('JOIN users'),
        'استعلام العد يضم JOIN لدعم البحث بالاسم'
      );
    }
  }));

test('A-29: بحث البلاغات مع الفلتر وضمان صلاحيات الطالب', () =>
  withTransaction(async (client) => {
    const token = makeToken();
    const ahmed = await createUser(client, 'student', `طالب ${token} أحمد`);
    const sara = await createUser(client, 'student', `طالب ${token} سارة`);
    const admin = await createUser(client, 'admin', 'مدير النظام');

    await insertReport(client, ahmed, {
      location: `معمل ${token} واحد`,
      description: `وصف ${token} مشترك`,
      status: 'done',
    });
    await insertReport(client, ahmed, {
      location: `معمل ${token} اثنين`,
      description: `وصف ${token} مشترك`,
      status: 'new',
    });
    await insertReport(client, sara, {
      location: `معمل ${token} ثلاثة`,
      description: `وصف ${token} مشترك`,
      status: 'done',
    });

    const { executor } = makeExecutor(client);

    const combined = await listReports(
      { id: admin, role: 'admin' },
      { search: `معمل ${token}`, status: 'done' },
      executor
    );
    assert.equal(combined.total, 2, 'البحث + الفلتر معًا');
    assert.ok(combined.reports.every((report) => report.status === 'done'));

    const studentScoped = await listReports(
      { id: ahmed, role: 'student' },
      { search: `معمل ${token}` },
      executor
    );
    assert.equal(studentScoped.total, 2, 'الطالب يرى بلاغاته المطابقة فقط');
    assert.ok(studentScoped.reports.every((report) => report.userId === ahmed));

    const injection = await listReports(
      { id: admin, role: 'admin' },
      { search: `%' OR '1'='1` },
      executor
    );
    assert.equal(injection.total, 0, 'محاولة حقن لا تُرجع كل الصفوف');
    assert.equal(injection.reports.length, 0);
  }));

test('A-29: بحث الحجوزات بالاسم أو القاعة أو التاريخ مع الحفاظ على الصلاحيات', () =>
  withTransaction(async (client) => {
    const token = makeToken();
    const ahmed = await createUser(client, 'student', `باحث ${token} أحمد`);
    const sara = await createUser(client, 'student', `باحث ${token} سارة`);
    const admin = await createUser(client, 'admin', 'مدير النظام');
    const roomA = await createRoom(client, `قاعة المؤتمرات ${token}`);
    const roomB = await createRoom(client, `قاعة الدراسة ${token}`);

    await insertBooking(client, roomA.id, ahmed, { date: '2031-03-07', status: 'approved' });
    await insertBooking(client, roomB.id, sara, { date: '2031-08-20', status: 'pending' });

    const { calls, executor } = makeExecutor(client);

    const byStudent = await listBookings(
      { id: admin, role: 'admin' },
      { search: `باحث ${token}` },
      executor
    );
    assert.equal(byStudent.length, 2);
    assert.ok(byStudent.every((booking) => booking.userName.includes(token)));

    const byRoom = await listBookings(
      { id: admin, role: 'admin' },
      { search: `المؤتمرات ${token}` },
      executor
    );
    assert.equal(byRoom.length, 1);
    assert.match(byRoom[0].roomName, /قاعة المؤتمرات/);

    const byDate = await listBookings(
      { id: admin, role: 'admin' },
      { search: '2031-03' },
      executor
    );
    assert.equal(byDate.length, 1);
    assert.equal(byDate[0].date, '2031-03-07');

    const searchCall = calls.find((call) => /ILIKE/.test(call.sql));
    assert.ok(searchCall.params.includes(`%باحث ${token}%`), 'معامل parameterized');

    const combined = await listBookings(
      { id: admin, role: 'admin' },
      { search: '2031', status: 'pending' },
      executor
    );
    assert.equal(combined.length, 1, 'بحث + فلتر حالة');
    assert.equal(combined[0].status, 'pending');

    const studentScoped = await listBookings(
      { id: sara, role: 'student' },
      { search: `باحث ${token} أحمد` },
      executor
    );
    assert.equal(studentScoped.length, 0, 'الطالب لا يرى حجوزات الآخرين مهما كان البحث');
  }));

test('A-29: بحث مراجع الإعلانات بالعنوان والنص مع استبعاد إعلانات الإدارة', () =>
  withTransaction(async (client) => {
    const token = makeToken();
    const student = await createUser(client, 'student', 'طالب إعلان');
    const admin = await createUser(client, 'admin', 'مدير إعلانات');

    await insertAnnouncement(client, student, {
      title: `مؤتمر ${token} السنوي`,
      body: `التسجيل ${token} مفتوح`,
      status: 'pending',
    });
    await insertAnnouncement(client, student, {
      title: `إعلان ${token} آخر`,
      body: `محاضرة مؤقتة ${token}`,
      status: 'approved',
    });
    await insertAnnouncement(client, admin, {
      title: `مؤتمر ${token} من الإدارة`,
      body: `إداري ${token}`,
      status: 'pending',
    });

    const { calls, executor } = makeExecutor(client);

    const byTitle = await listReview({ search: `مؤتمر ${token}` }, executor);
    assert.equal(byTitle.length, 1, 'البحث بالعنوان يستبعد إعلان الإدارة');
    assert.equal(byTitle[0].title, `مؤتمر ${token} السنوي`);

    const byBody = await listReview({ search: `مؤقتة ${token}` }, executor);
    assert.equal(byBody.length, 1, 'البحث بالنص');
    assert.equal(byBody[0].title, `إعلان ${token} آخر`);

    const combined = await listReview({ search: `مؤتمر ${token}`, status: 'pending' }, executor);
    assert.equal(combined.length, 1, 'بحث + فلتر حالة');
    assert.equal(combined[0].status, 'pending');

    const searchCall = calls.find((call) => /ILIKE/.test(call.sql));
    assert.ok(searchCall, 'بحث parameterized عبر ILIKE');
    assert.ok(searchCall.sql.includes(`u.role <> 'admin'`), 'شرط استبعاد الإدارة محفوظ');

    const injection = await listReview({ search: `%' OR '1'='1` }, executor);
    assert.equal(injection.length, 0, 'الحقن لا يُرجع نتائج');
  }));

test.after(async () => {
  await pool.end();
});
