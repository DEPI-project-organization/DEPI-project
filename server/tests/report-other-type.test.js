const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const { createReport, getReport, listReports } = await import(
  '../src/services/reports.service.js'
);
const { validateCreateReport, REPORT_TYPES } = await import(
  '../src/validators/reports.validators.js'
);
const { pool } = await import('../src/config/database.js');
const ApiError = (await import('../src/utils/ApiError.js')).default;

const MESSAGES = {
  invalidType: 'نوع العطل غير صالح',
  missingOtherText: 'الرجاء إدخال نص العطل الآخر',
  otherTextWithOtherTypes: 'نص العطل الآخر يُسمح فقط مع نوع "أخرى"',
  blankLocation: 'الرجاء إدخال مكان العطل',
  shortDescription: 'الرجاء إدخال وصف واضح للمشكلة (5 أحرف على الأقل)',
};

const OTHER_TEXT = 'سخان مياه بالدور الثاني';

function expectApiError400(fn, expectedMessage) {
  let caught = null;
  try {
    fn();
  } catch (error) {
    caught = error;
  }
  assert.ok(caught, 'كان من المتوقع رمي ApiError');
  assert.equal(caught.name, 'ApiError');
  assert.equal(caught.statusCode, 400);
  assert.equal(caught.message, expectedMessage);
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
    [`OtherType Student ${suffix}`, `other-type-${suffix}@test.local`]
  );
  return Number(rows[0].id);
}

function validBody(overrides = {}) {
  return {
    type: 'electricity',
    location: 'المبنى A - قاعة 3',
    description: 'وصف واضح للمشكلة',
    ...overrides,
  };
}

test('O1: الأنواع المقبولة تشمل other (5 أنواع) ولا يُقبل نوع غير معروف', () => {
  assert.deepEqual(REPORT_TYPES, ['electricity', 'ac', 'furniture', 'internet', 'other']);

  expectApiError400(
    () => validateCreateReport({ body: validBody({ type: 'bogus-type' }) }),
    MESSAGES.invalidType
  );
});

test('O2: validateCreateReport يرفض type=other بدون نص بـ 400', () => {
  expectApiError400(
    () => validateCreateReport({ body: validBody({ type: 'other' }) }),
    MESSAGES.missingOtherText
  );

  expectApiError400(
    () => validateCreateReport({ body: validBody({ type: 'other', otherText: '   ' }) }),
    MESSAGES.missingOtherText
  );

  expectApiError400(
    () => validateCreateReport({ body: validBody({ type: 'other', otherText: '' }) }),
    MESSAGES.missingOtherText
  );
});

test('O3: validateCreateReport يرفض إرسال النص مع نوع عادي بـ 400', () => {
  for (const type of ['electricity', 'ac', 'furniture', 'internet']) {
    expectApiError400(
      () => validateCreateReport({ body: validBody({ type, otherText: OTHER_TEXT }) }),
      MESSAGES.otherTextWithOtherTypes
    );
  }
});

test('O4: validateCreateReport يقبل type=other مع نص ونوع عادي بدون نص', () => {
  assert.doesNotThrow(() =>
    validateCreateReport({ body: validBody({ type: 'other', otherText: OTHER_TEXT }) })
  );

  assert.doesNotThrow(() => validateCreateReport({ body: validBody({ type: 'ac' }) }));

  assert.doesNotThrow(() =>
    validateCreateReport({ body: validBody({ type: 'internet', otherText: undefined }) })
  );
});

test('O5: createReport بـ other يحفظ other_text فعلاً في القاعدة ويرجعه getReport و listReports', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    const user = { id: studentId, name: 'OtherType Student', role: 'student' };
    const executor = { query: (text, params) => client.query(text, params) };

    const created = await createReport(
      user,
      validBody({ type: 'other', otherText: `  ${OTHER_TEXT}  ` }),
      null,
      executor
    );

    assert.equal(created.type, 'other');
    assert.equal(created.otherText, OTHER_TEXT, 'القيمة المُرجعة بعد قص المسافات');

    const { rows } = await client.query(
      'SELECT type, other_text FROM reports WHERE id = $1',
      [created.id]
    );
    assert.equal(rows.length, 1, 'البلاغ محفوظ في القاعدة');
    assert.equal(rows[0].type, 'other');
    assert.equal(rows[0].other_text, OTHER_TEXT, 'القيمة الحقيقية في العمود other_text');

    const fetched = await getReport(created.id, user, executor);
    assert.equal(fetched.otherText, OTHER_TEXT);
    assert.equal(fetched.type, 'other');

    const { reports } = await listReports(user, { limit: 100 }, executor);
    const fromList = reports.find((report) => report.id === created.id);
    assert.ok(fromList, 'البلاغ موجود في قائمة البلاغات');
    assert.equal(fromList.otherText, OTHER_TEXT);
    assert.equal(fromList.type, 'other');
  }));

test('O6: createReport بنوع عادي بدون نص ينجح و other_text يبقى NULL في القاعدة', () =>
  withTransaction(async (client) => {
    const studentId = await createStudent(client);
    const user = { id: studentId, name: 'OtherType Student', role: 'student' };
    const executor = { query: (text, params) => client.query(text, params) };

    const created = await createReport(user, validBody({ type: 'electricity' }), null, executor);

    assert.equal(created.type, 'electricity');
    assert.equal(created.otherText, null, 'لا نص مع النوع العادي');

    const { rows } = await client.query(
      'SELECT type, other_text FROM reports WHERE id = $1',
      [created.id]
    );
    assert.equal(rows.length, 1);
    assert.equal(rows[0].type, 'electricity');
    assert.equal(rows[0].other_text, null, 'العمود other_text فارغ فعلاً في القاعدة');

    const fetched = await getReport(created.id, user, executor);
    assert.equal(fetched.otherText, null);
  }));

test.after(async () => {
  await pool.end();
});
