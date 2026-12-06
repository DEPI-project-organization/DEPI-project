const assert = (await import('node:assert/strict')).default;
const test = (await import('node:test')).default;
const { randomUUID } = await import('node:crypto');

const { unreadCount, markAsRead, markAllAsRead } = await import(
  '../src/services/notifications.service.js'
);
const { pool } = await import('../src/config/database.js');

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

async function createFixtures(client) {
  const suffix = randomUUID();

  const { rows: ownerRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`S-12 Owner ${suffix}`, `s12-owner-${suffix}@test.local`]
  );
  const { rows: otherRows } = await client.query(
    `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, 'x', 'student') RETURNING id`,
    [`S-12 Other ${suffix}`, `s12-other-${suffix}@test.local`]
  );

  const ownerId = Number(ownerRows[0].id);
  const otherId = Number(otherRows[0].id);

  async function insertNotification(userId, text, isRead) {
    const { rows } = await client.query(
      `INSERT INTO notifications (user_id, text, link, is_read) VALUES ($1, $2, $3, $4) RETURNING id`,
      [userId, text, '/student/bookings', isRead]
    );
    return Number(rows[0].id);
  }

  const ownerUnreadA = await insertNotification(
    ownerId,
    `S-12 owner unread A ${suffix}`,
    false
  );
  const ownerUnreadB = await insertNotification(
    ownerId,
    `S-12 owner unread B ${suffix}`,
    false
  );
  const ownerRead = await insertNotification(
    ownerId,
    `S-12 owner already read ${suffix}`,
    true
  );
  const otherUnread = await insertNotification(
    otherId,
    `S-12 other unread ${suffix}`,
    false
  );

  return { ownerId, otherId, ownerUnreadA, ownerUnreadB, ownerRead, otherUnread };
}

test('unreadCount يعد الإشعارات غير المقروءة للمستخدم فقط', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);

    assert.equal(await unreadCount(fx.ownerId, client), 2);
    assert.equal(await unreadCount(fx.otherId, client), 1);

    const { rows } = await client.query(
      'SELECT COUNT(*)::int AS total FROM notifications WHERE user_id = $1',
      [fx.ownerId]
    );
    assert.equal(rows[0].total, 3, 'الإشعار المقروء محفوظ ولا يُحسب كغير مقروء');
  }));

test('markAsRead يحوّل الإشعار إلى مقروء وينقص العدد فوراً', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);

    assert.equal(await markAsRead(fx.ownerId, fx.ownerUnreadA, client), true);
    assert.equal(await unreadCount(fx.ownerId, client), 1);

    const { rows } = await client.query(
      'SELECT is_read FROM notifications WHERE id = $1',
      [fx.ownerUnreadA]
    );
    assert.equal(rows[0].is_read, true);

    const { rows: readRows } = await client.query(
      'SELECT is_read FROM notifications WHERE id = $1',
      [fx.ownerRead]
    );
    assert.equal(readRows[0].is_read, true, 'الإشعار المقروء مسبقاً لا يتغيّر');

    assert.equal(
      await unreadCount(fx.otherId, client),
      1,
      'إشعارات مستخدم آخر لا تتأثر'
    );
  }));

test('markAsRead محدود بمالك الإشعار ولا يغيّر إشعار مستخدم آخر', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);

    assert.equal(await markAsRead(fx.otherId, fx.ownerUnreadA, client), false);
    assert.equal(await unreadCount(fx.ownerId, client), 2);

    const { rows } = await client.query(
      'SELECT is_read FROM notifications WHERE id = $1',
      [fx.ownerUnreadA]
    );
    assert.equal(rows[0].is_read, false, 'إشعار المالك يبقى غير مقروء');
  }));

test('markAllAsRead يحدد كل إشعارات المستخدم فقط دون المساس بمستخدم آخر', () =>
  withTransaction(async (client) => {
    const fx = await createFixtures(client);

    await markAllAsRead(fx.ownerId, client);

    assert.equal(await unreadCount(fx.ownerId, client), 0);
    assert.equal(await unreadCount(fx.otherId, client), 1);

    const { rows: otherRows } = await client.query(
      'SELECT is_read FROM notifications WHERE id = $1',
      [fx.otherUnread]
    );
    assert.equal(otherRows[0].is_read, false, 'إشعار المستخدم الآخر يبقى غير مقروء');

    const { rows: ownerRows } = await client.query(
      'SELECT COUNT(*)::int AS remaining FROM notifications WHERE user_id = $1 AND is_read = FALSE',
      [fx.ownerId]
    );
    assert.equal(ownerRows[0].remaining, 0);
  }));

test.after(async () => {
  await pool.end();
});
