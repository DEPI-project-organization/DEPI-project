const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { PassThrough } = await import('node:stream');
const { readdirSync } = await import('node:fs');

const jwt = (await import('jsonwebtoken')).default;
const { createApp } = await import('../src/app.js');
const { pool } = await import('../src/config/database.js');
const { validateCreateReport } = await import('../src/validators/reports.validators.js');
const { uploadReportImage, UPLOADS_DIR } = await import('../src/middleware/upload.js');

const UPLOADS_COUNT_BEFORE = readdirSync(UPLOADS_DIR).length;
const MESSAGES = {
  missingToken: 'توكن المصادقة مفقود',
  invalidToken: 'توكن المصادقة غير صالح أو منتهي الصلاحية',
  invalidType: 'نوع العطل غير صالح',
  blankLocation: 'الرجاء إدخال مكان العطل',
  shortDescription: 'الرجاء إدخال وصف واضح للمشكلة (5 أحرف على الأقل)',
  missingFile: 'الرجاء إرفاق صورة عطل (JPG أو PNG)',
  badFileType: 'نوع الملف غير مدعوم، الرجاء رفع صورة بصيغة JPG أو PNG فقط',
};

let dbQueryCalls = 0;
const originalPoolQuery = pool.query;
pool.query = function trackedPoolQuery(...args) {
  dbQueryCalls += 1;
  return originalPoolQuery.apply(this, args);
};

async function withServer(run) {
  const app = createApp();
  const server = app.listen(0);
  try {
    const { port } = server.address();
    await run(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
}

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

function makeMultipartRequest(parts) {
  const boundary = '----CreateReportTestBoundary';
  const chunks = [];

  for (const part of parts) {
    chunks.push(Buffer.from(`--${boundary}\r\n`));
    if (part.filename !== undefined) {
      chunks.push(
        Buffer.from(
          `Content-Disposition: form-data; name="${part.name}"; filename="${part.filename}"\r\n`
        )
      );
      chunks.push(Buffer.from(`Content-Type: ${part.contentType}\r\n`));
    } else {
      chunks.push(Buffer.from(`Content-Disposition: form-data; name="${part.name}"\r\n`));
    }
    chunks.push(Buffer.from('\r\n'));
    chunks.push(Buffer.from(part.value));
    chunks.push(Buffer.from('\r\n'));
  }
  chunks.push(Buffer.from(`--${boundary}--\r\n`));

  const body = Buffer.concat(chunks);
  const req = new PassThrough();
  req.headers = {
    'content-type': `multipart/form-data; boundary=${boundary}`,
    'content-length': String(body.length),
  };
  req.method = 'POST';
  req.httpVersion = '1.1';

  return { req, body };
}

function runUploadMiddleware(parts) {
  const { req, body } = makeMultipartRequest(parts);
  return new Promise((resolve, reject) => {
    req.on('error', reject);
    uploadReportImage(req, {}, (error) => resolve({ error, req }));
    req.end(body);
  });
}

test('B1: POST /api/reports بدون Authorization يرجع 401 قبل أي استعلام قاعدة بيانات', async () => {
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/reports`, { method: 'POST' });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.deepEqual(body, { message: MESSAGES.missingToken });
  });
});

test('B2: توكن موقّع بسر خاطئ يرجع 401 قبل أي استعلام قاعدة بيانات', async () => {
  const bogusToken = jwt.sign({ sub: '1' }, 'wrong-secret-for-report-create-test');
  await withServer(async (base) => {
    const res = await fetch(`${base}/api/reports`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${bogusToken}` },
    });
    assert.equal(res.status, 401);
    const body = await res.json();
    assert.deepEqual(body, { message: MESSAGES.invalidToken });
  });
});

test('B3: validateCreateReport يرفض نوع عطل غير صالح بـ 400', () => {
  expectApiError400(
    () =>
      validateCreateReport({
        body: { type: 'bogus-type', location: 'المبنى A - قاعة 3', description: 'وصف كافٍ' },
      }),
    MESSAGES.invalidType
  );
});

test('B4: validateCreateReport يرفض مكاناً فارغاً (أبيض) بـ 400', () => {
  expectApiError400(
    () => validateCreateReport({ body: { type: 'ac', location: '   ', description: 'وصف كافٍ' } }),
    MESSAGES.blankLocation
  );
});

test('B5: validateCreateReport يرفض وصفاً أقصر من 5 أحرف بـ 400', () => {
  expectApiError400(
    () => validateCreateReport({ body: { type: 'ac', location: 'قاعة 3', description: 'قصير' } }),
    MESSAGES.shortDescription
  );
});

test('B6: validateCreateReport يقبل بلاغاً صالحاً دون رمي خطأ', () => {
  assert.doesNotThrow(() =>
    validateCreateReport({
      body: {
        type: 'electricity',
        location: 'المبنى A - قاعة 3',
        description: 'وصف واضح للمشكلة',
      },
    })
  );
});

test('B7: uploadReportImage بدون ملف image يرجع 400 ولا يكتب أي ملف', async () => {
  const { error, req } = await runUploadMiddleware([
    { name: 'type', value: 'ac' },
    { name: 'location', value: 'المبنى A - قاعة 3' },
    { name: 'description', value: 'وصف كافٍ للمشكلة' },
  ]);

  assert.ok(error, 'كان من المتوقع next(ApiError) لغياب ملف الصورة');
  assert.equal(error.name, 'ApiError');
  assert.equal(error.statusCode, 400);
  assert.equal(error.message, MESSAGES.missingFile);
  assert.equal(req.file, undefined);
  assert.equal(readdirSync(UPLOADS_DIR).length, UPLOADS_COUNT_BEFORE);
});

test('B8: uploadReportImage يرفض ملف text/plain بـ 400 ولا يكتب أي ملف', async () => {
  const { error, req } = await runUploadMiddleware([
    { name: 'type', value: 'ac' },
    { name: 'location', value: 'المبنى A - قاعة 3' },
    { name: 'description', value: 'وصف كافٍ للمشكلة' },
    { name: 'image', filename: 'notes.txt', contentType: 'text/plain', value: 'not an image' },
  ]);

  assert.ok(error, 'كان من المتوقع next(ApiError) لنوع ملف غير مدعوم');
  assert.equal(error.name, 'ApiError');
  assert.equal(error.statusCode, 400);
  assert.equal(error.message, MESSAGES.badFileType);
  assert.equal(req.file, undefined);
  assert.equal(readdirSync(UPLOADS_DIR).length, UPLOADS_COUNT_BEFORE);
});

test.after(() => {
  assert.equal(
    dbQueryCalls,
    0,
    'هذا الملف يجب ألا يستدعي أي استعلام قاعدة بيانات (R1-ج: تأجيل مسار النجاح)'
  );
  assert.equal(
    readdirSync(UPLOADS_DIR).length,
    UPLOADS_COUNT_BEFORE,
    'عدد ملفات uploads يجب ألا يتغير بعد الاختبارات'
  );
});
