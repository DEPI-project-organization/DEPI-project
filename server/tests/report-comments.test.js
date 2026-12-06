const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const { addComment, listComments } = await import('../src/services/reports.service.js');
const { validateComment } = await import('../src/validators/reports.validators.js');
const { pool } = await import('../src/config/database.js');
const ApiError = (await import('../src/utils/ApiError.js')).default;

function makeExecutor(client) {
  return {
    executor: {
      query(text, params) {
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

async function createUser(client, role, prefix) {
  const suffix = randomUUID();
  const name = `${prefix} ${suffix}`;
  const { rows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', $3) RETURNING id`,
    [name, `${prefix.toLowerCase()}-${suffix}@test.local`, role]
  );
  return { id: Number(rows[0].id), name, role };
}

async function insertReport(client, userId) {
  const { rows } = await client.query(
    `
      INSERT INTO reports (user_id, type, location, description, image_url, status)
      VALUES ($1, 'electricity', 'قاعة', 'وصف البلاغ', NULL, 'new')
      RETURNING id
    `,
    [userId]
  );
  return Number(rows[0].id);
}

function asUser(record) {
  return { id: record.id, name: record.name, role: record.role };
}

test('S-3: addComment يُرجع التعليق المنشأ بالكامل ويخزنه فعلياً في قاعدة البيانات', () =>
  withTransaction(async (client) => {
    const owner = await createUser(client, 'student', 'S3 Owner');
    const reportId = await insertReport(client, owner.id);

    const { executor } = makeExecutor(client);
    const created = await addComment(reportId, asUser(owner), '  تعليق الاختبار  ', executor);

    assert.equal(typeof created.id, 'number');
    assert.equal(created.userId, owner.id);
    assert.equal(created.userName, owner.name);
    assert.equal(created.userRole, 'student');
    assert.equal(created.isAdmin, false);
    assert.equal(created.text, 'تعليق الاختبار', 'النص يُحفظ بعد TRIM');
    assert.ok(created.createdAt, 'createdAt موجود');

    const { rows } = await client.query(
      'SELECT report_id, user_id, text FROM report_comments WHERE id = $1',
      [created.id]
    );
    assert.equal(rows.length, 1, 'صف التعليق موجود فعلاً');
    assert.equal(Number(rows[0].report_id), reportId);
    assert.equal(Number(rows[0].user_id), owner.id);
    assert.equal(rows[0].text, 'تعليق الاختبار');

    const comments = await listComments(reportId, asUser(owner), executor);
    assert.equal(comments.length, 1, 'التعليق المنشأ يظهر في listComments');
    assert.equal(comments[0].id, created.id);
    assert.equal(comments[0].text, created.text);
  }));

test('S-3: addComment يفرض قواعد الملكية والإدارة (403/404)', () =>
  withTransaction(async (client) => {
    const owner = await createUser(client, 'student', 'S3 Owner');
    const other = await createUser(client, 'student', 'S3 Other');
    const admin = await createUser(client, 'admin', 'S3 Admin');
    const reportId = await insertReport(client, owner.id);

    const { executor } = makeExecutor(client);

    await assert.rejects(
      () => addComment(reportId, asUser(other), 'محاولة غير مصرح بها', executor),
      (error) => error instanceof ApiError && error.statusCode === 403
    );

    const asAdmin = await addComment(reportId, asUser(admin), 'رد الإدارة', executor);
    assert.equal(asAdmin.isAdmin, true);
    assert.equal(asAdmin.userRole, 'admin');

    await assert.rejects(
      () => addComment(999999999, asUser(owner), 'تعليق لبلاغ غير موجود', executor),
      (error) => error instanceof ApiError && error.statusCode === 404
    );

    const { rows } = await client.query(
      'SELECT COUNT(*)::int AS total FROM report_comments WHERE report_id = $1',
      [reportId]
    );
    assert.equal(rows[0].total, 1, 'محاولات 403 و404 لم تُنشئ أي تعليق');
  }));

test('S-3: validateComment يرفض المدخلات الفارغة وغير النصية بـ 400', () => {
  const invalidBodies = [{}, { text: '' }, { text: '     ' }, { text: 123 }, { text: null }];

  for (const body of invalidBodies) {
    assert.throws(
      () => validateComment({ body }),
      (error) => error instanceof ApiError && error.statusCode === 400,
      `يجب رفض ${JSON.stringify(body)}`
    );
  }

  assert.throws(
    () => validateComment({}),
    (error) => error instanceof ApiError && error.statusCode === 400,
    'طلب بدون body يجب أن يُرفض'
  );

  validateComment({ body: { text: 'تعليق صالح' } });
});

test.after(async () => {
  await pool.end();
});
