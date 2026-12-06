const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;

const jwt = (await import('jsonwebtoken')).default;
const { pool } = await import('../src/config/database.js');
const { env } = await import('../src/config/env.js');
const { createApp } = await import('../src/app.js');
const { validateCreateBooking } = await import('../src/validators/bookings.validators.js');

const MESSAGES = {
  pastDate: 'لا يمكن الحجز في تاريخ سابق',
};

const FAKE_USER = {
  id: 1,
  name: 'طالب الاختبار',
  email: 's13-student@example.com',
  role: 'student',
  password_changed_at: null,
};

const FAKE_ROOM_ID = 1;
const FAKE_ROOM_NAME = 'قاعة الاختبار';
const FAKE_BOOKING_ID = 9001;

let executedSql = [];
let fakeQueryCalls = 0;

const pad = (value) => String(value).padStart(2, '0');

function shiftISO(days) {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + days);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function dispatchSql(sql, params) {
  if (sql.includes('FROM users')) {
    return { rows: [FAKE_USER] };
  }
  if (sql.includes('UPDATE bookings SET')) {
    return { rows: [] };
  }
  if (sql.includes('FROM rooms WHERE id')) {
    return { rows: [{ id: FAKE_ROOM_ID, name: FAKE_ROOM_NAME }] };
  }
  if (sql.includes('INSERT INTO bookings')) {
    const [roomId, userId, date, startTime, endTime, reason] = params || [];
    return {
      rows: [
        {
          id: FAKE_BOOKING_ID,
          room_id: Number(roomId),
          user_id: Number(userId),
          date,
          start_time: startTime,
          end_time: endTime,
          reason: reason ?? null,
          status: 'pending',
          reject_reason: null,
          created_at: '2026-01-01T00:00:00.000Z',
        },
      ],
    };
  }
  return { rows: [] };
}

async function fakeQuery(sql, params) {
  fakeQueryCalls += 1;
  const text = String(sql);
  executedSql.push(text);
  return dispatchSql(text, params);
}

const originalPoolQuery = pool.query;
const originalPoolConnect = pool.connect;

pool.query = fakeQuery;
pool.connect = async function fakeConnect() {
  return {
    query: fakeQuery,
    release() {},
  };
};

function resetSqlLog() {
  executedSql = [];
}

const TOKEN = jwt.sign({ sub: String(FAKE_USER.id) }, env.jwtSecret);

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

async function postBooking(base, payload) {
  return fetch(`${base}/api/bookings`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${TOKEN}`,
    },
    body: JSON.stringify(payload),
  });
}

test('S13-1: تاريخ سابق عبر الخادم مباشرة يرجع 400 ولا ينفذ أي INSERT', async () => {
  resetSqlLog();

  await withServer(async (base) => {
    const res = await postBooking(base, {
      roomId: FAKE_ROOM_ID,
      date: shiftISO(-1),
      startTime: '08:00',
      endTime: '10:00',
      reason: 'اختبار تاريخ سابق',
    });

    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.message, MESSAGES.pastDate);
  });

  assert.ok(
    executedSql.some((sql) => sql.includes('FROM users')),
    'يجب أن يمر الطلب بمصادقة المستخدم'
  );
  assert.ok(
    executedSql.some((sql) => sql.includes('UPDATE bookings SET')),
    'يجب أن يمر المسار بانتهاء صلاحية الحجوزات القديمة (ضمن المحاكاة)'
  );
  assert.ok(
    !executedSql.some((sql) => sql.includes('INSERT INTO bookings')),
    'لا يجب أن يحدث أي INSERT عند التاريخ السابق'
  );
});

test('S13-2: تاريخ اليوم عبر الخادم يرجع 201 بحجز قيد الانتظار', async () => {
  resetSqlLog();
  const today = shiftISO(0);

  await withServer(async (base) => {
    const res = await postBooking(base, {
      roomId: FAKE_ROOM_ID,
      date: today,
      startTime: '08:00',
      endTime: '10:00',
      reason: 'اختبار تاريخ اليوم',
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.booking, 'يجب أن يرجع الحجز في booking');
    assert.equal(body.booking.date, today);
    assert.equal(body.booking.status, 'pending');
    assert.equal(body.booking.roomId, FAKE_ROOM_ID);
    assert.equal(body.booking.startTime, '08:00');
    assert.equal(body.booking.endTime, '10:00');
  });

  assert.ok(
    executedSql.some((sql) => sql.includes('INSERT INTO bookings')),
    'يجب أن يمر المسار الكامل حتى INSERT (ضمن المحاكاة)'
  );
});

test('S13-3: تاريخ الغد عبر الخادم يرجع 201 بحجز قيد الانتظار', async () => {
  resetSqlLog();
  const tomorrow = shiftISO(1);

  await withServer(async (base) => {
    const res = await postBooking(base, {
      roomId: FAKE_ROOM_ID,
      date: tomorrow,
      startTime: '08:00',
      endTime: '10:00',
      reason: 'اختبار تاريخ الغد',
    });

    assert.equal(res.status, 201);
    const body = await res.json();
    assert.ok(body.booking, 'يجب أن يرجع الحجز في booking');
    assert.equal(body.booking.date, tomorrow);
    assert.equal(body.booking.status, 'pending');
    assert.equal(body.booking.roomId, FAKE_ROOM_ID);
  });

  assert.ok(
    executedSql.some((sql) => sql.includes('INSERT INTO bookings')),
    'يجب أن يمر المسار الكامل حتى INSERT (ضمن المحاكاة)'
  );
});

test('S13-4: تجاوز الواجهة الأمامية - المدقق الشكلي يقبل التاريخ السابق لكن الخدمة ترفضه بـ 400', async () => {
  resetSqlLog();
  const payload = {
    roomId: FAKE_ROOM_ID,
    date: shiftISO(-1),
    startTime: '08:00',
    endTime: '10:00',
    reason: 'اختبار تجاوز',
  };

  assert.doesNotThrow(
    () => validateCreateBooking({ body: payload }),
    'validateCreateBooking شكلي فقط ولا يفحص سلامة التاريخ'
  );

  await withServer(async (base) => {
    const res = await postBooking(base, payload);
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.equal(body.message, MESSAGES.pastDate);
  });

  assert.ok(
    !executedSql.some((sql) => sql.includes('INSERT INTO bookings')),
    'لا يجب أن يحدث أي INSERT عند تجاوز الواجهة'
  );
});

test.after(() => {
  assert.ok(fakeQueryCalls > 0, 'يجب أن تكون المحاكاة استُخدمت فعلياً');
  assert.equal(
    pool.totalCount,
    0,
    'يجب ألا يُفتح أي اتصال حقيقي بقاعدة البيانات (عزل كامل)'
  );
  pool.query = originalPoolQuery;
  pool.connect = originalPoolConnect;
});
