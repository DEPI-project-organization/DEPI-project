const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;

const { createApp } = await import('../src/app.js');

test('responses do not include the X-Powered-By header', async () => {
  const app = createApp();
  const server = app.listen(0);
  try {
    const { port } = server.address();
    const res = await fetch(`http://127.0.0.1:${port}/api/__x-powered-by-probe`);
    assert.equal(res.status, 404);
    assert.equal(res.headers.get('x-powered-by'), null);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
