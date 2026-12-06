const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;

const { createApp } = await import('../src/app.js');
const { env } = await import('../src/config/env.js');

const ALLOWED_ORIGIN = env.clientUrl;
const DISALLOWED_ORIGIN = 'http://not-allowed.example.test';

// مسار غير موجود عن قصد: يمرّ بالـ middlewares (CORS/JSON/404) دون أي لمس لقاعدة البيانات
const PROBE_PATH = '/api/__cors-probe';
const PREFLIGHT_PATH = '/api/reports';

async function withServer(run) {
  const app = createApp();
  const server = app.listen(0);
  try {
    const { port } = server.address();
    await run({ base: `http://127.0.0.1:${port}` });
  } finally {
    await new Promise((resolve) => {
      server.close(resolve);
      if (typeof server.closeAllConnections === 'function') {
        server.closeAllConnections();
      }
    });
  }
}

function sendPreflight(base, { origin, method = 'POST', requestHeaders } = {}) {
  const headers = {};
  if (origin) headers.Origin = origin;
  headers['Access-Control-Request-Method'] = method;
  if (requestHeaders) headers['Access-Control-Request-Headers'] = requestHeaders;
  return fetch(`${base}${PREFLIGHT_PATH}`, { method: 'OPTIONS', headers });
}

function allowMethods(res) {
  return (res.headers.get('access-control-allow-methods') || '')
    .split(',')
    .map((value) => value.trim().toUpperCase())
    .filter(Boolean);
}

function allowHeaders(res) {
  return (res.headers.get('access-control-allow-headers') || '')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

test('CORS: الطلب من الـ Frontend origin المسموح يعيد Access-Control-Allow-Origin بالقيمة الصحيحة', () =>
  withServer(async ({ base }) => {
    const res = await fetch(`${base}${PROBE_PATH}`, {
      headers: { Origin: ALLOWED_ORIGIN },
    });

    assert.equal(res.headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    assert.notEqual(res.headers.get('access-control-allow-origin'), '*');
  }));

test('CORS: Origin غير مسموح — Access-Control-Allow-Origin لا تطابقه (المتصفح يرفضه)', () =>
  withServer(async ({ base }) => {
    const actual = await fetch(`${base}${PROBE_PATH}`, {
      headers: { Origin: DISALLOWED_ORIGIN },
    });
    const actualAcao = actual.headers.get('access-control-allow-origin');

    assert.notEqual(actualAcao, DISALLOWED_ORIGIN);
    assert.notEqual(actualAcao, '*');
    assert.ok(
      actualAcao === null || actualAcao === ALLOWED_ORIGIN,
      `قيمة غير متوقعة لـ Access-Control-Allow-Origin: ${actualAcao}`
    );

    const preflight = await sendPreflight(base, {
      origin: DISALLOWED_ORIGIN,
      method: 'POST',
      requestHeaders: 'authorization, content-type',
    });
    const preflightAcao = preflight.headers.get('access-control-allow-origin');

    assert.notEqual(preflightAcao, DISALLOWED_ORIGIN);
    assert.notEqual(preflightAcao, '*');
    assert.ok(
      preflightAcao === null || preflightAcao === ALLOWED_ORIGIN,
      `قيمة غير متوقعة لـ Access-Control-Allow-Origin في الـ preflight: ${preflightAcao}`
    );
  }));

test('CORS: اختبار OPTIONS preflight يُجاب بـ 204 ورؤوس CORS الصحيحة', () =>
  withServer(async ({ base }) => {
    const res = await sendPreflight(base, {
      origin: ALLOWED_ORIGIN,
      method: 'POST',
      requestHeaders: 'authorization, content-type',
    });

    assert.equal(res.status, 204);
    assert.equal(res.headers.get('access-control-allow-origin'), ALLOWED_ORIGIN);
    assert.equal(res.headers.get('access-control-allow-credentials'), 'true');
    assert.ok(
      allowMethods(res).includes('POST'),
      `Access-Control-Allow-Methods: ${res.headers.get('access-control-allow-methods')}`
    );
  }));

test('CORS: الـ preflight يسمح بـ Authorization', () =>
  withServer(async ({ base }) => {
    const res = await sendPreflight(base, {
      origin: ALLOWED_ORIGIN,
      method: 'GET',
      requestHeaders: 'authorization',
    });

    assert.equal(res.status, 204);
    assert.ok(
      allowHeaders(res).includes('authorization'),
      `Access-Control-Allow-Headers: ${res.headers.get('access-control-allow-headers')}`
    );

    const requested = (res.headers.get('access-control-allow-headers') || '').toLowerCase();
    assert.ok(requested.includes('authorization'));
  }));

test('CORS: الـ preflight يسمح بـ Content-Type', () =>
  withServer(async ({ base }) => {
    const res = await sendPreflight(base, {
      origin: ALLOWED_ORIGIN,
      method: 'POST',
      requestHeaders: 'content-type',
    });

    assert.equal(res.status, 204);
    assert.ok(
      allowHeaders(res).includes('content-type'),
      `Access-Control-Allow-Headers: ${res.headers.get('access-control-allow-headers')}`
    );
  }));

test('CORS: الطلبات التي لا تحتوي على Origin تُعالج بشكل طبيعي دون انعكاس لـ * أو origin آخر', () =>
  withServer(async ({ base }) => {
    const res = await fetch(`${base}${PROBE_PATH}`);

    assert.equal(res.status, 404);
    const acao = res.headers.get('access-control-allow-origin');
    assert.ok(
      acao === null || acao === ALLOWED_ORIGIN,
      `قيمة غير متوقعة لـ Access-Control-Allow-Origin: ${acao}`
    );
    assert.notEqual(acao, '*');
    assert.notEqual(acao, DISALLOWED_ORIGIN);

    const preflight = await fetch(`${base}${PREFLIGHT_PATH}`, {
      method: 'OPTIONS',
      headers: { 'Access-Control-Request-Method': 'POST' },
    });

    assert.equal(preflight.status, 204);
    assert.ok(allowMethods(preflight).includes('POST'));
  }));

test('CORS: الإعدادات تعمل مع الطرق المستخدمة فعليًا في المشروع (GET, HEAD, POST, PATCH, DELETE)', () =>
  withServer(async ({ base }) => {
    const usedMethods = ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'];

    for (const method of usedMethods) {
      const preflight = await sendPreflight(base, {
        origin: ALLOWED_ORIGIN,
        method,
        requestHeaders: 'authorization, content-type',
      });

      assert.equal(preflight.status, 204, `preflight ${method}`);
      assert.equal(
        preflight.headers.get('access-control-allow-origin'),
        ALLOWED_ORIGIN,
        `preflight ${method}`
      );
      assert.ok(
        allowMethods(preflight).includes(method),
        `${method} غير مسموح في Access-Control-Allow-Methods: ${preflight.headers.get('access-control-allow-methods')}`
      );

      const hasBody = method === 'POST' || method === 'PATCH';
      const res = await fetch(`${base}${PROBE_PATH}`, {
        method,
        headers: {
          Origin: ALLOWED_ORIGIN,
          Authorization: 'Bearer cors-test-token',
          'Content-Type': 'application/json',
        },
        body: hasBody ? JSON.stringify({ probe: true }) : undefined,
      });

      assert.equal(res.status, 404, `طلب ${method} يجب أن يمرّ حتى الـ 404`);
      assert.equal(
        res.headers.get('access-control-allow-origin'),
        ALLOWED_ORIGIN,
        `الطلب الفعلي ${method}`
      );
      assert.equal(res.headers.get('access-control-allow-credentials'), 'true', `الطلب الفعلي ${method}`);
    }
  }));
