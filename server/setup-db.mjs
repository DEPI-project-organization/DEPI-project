// setup-db.mjs
// Creates the university_portal database on the fresh PostgreSQL cluster,
// runs all migrations, then the seed. Run from the "server" folder:
//     node setup-db.mjs
import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import pg from 'pg';

const serverDir = process.cwd();
const envPath = path.join(serverDir, '.env');
if (!fs.existsSync(envPath)) {
  console.error('X  .env not found here. cd into the server folder first.');
  process.exit(1);
}

const envText = fs.readFileSync(envPath, 'utf8');
const match = envText.match(/^\s*DATABASE_URL\s*=\s*(.+)$/m);
if (!match) { console.error('X  DATABASE_URL not found in .env'); process.exit(1); }
const dbUrl = match[1].trim().replace(/^["']|["']$/g, '');

const u = new URL(dbUrl);
const dbName = (u.pathname || '').replace(/^\//, '') || 'university_portal';
const cfg = {
  host: u.hostname || 'localhost',
  port: Number(u.port || 5432),
  user: decodeURIComponent(u.username || 'postgres'),
  password: decodeURIComponent(u.password || ''),
};
console.log(`>  target ${cfg.user}@${cfg.host}:${cfg.port}/${dbName}`);

const admin = new pg.Client({ ...cfg, database: 'postgres' });
await admin.connect();
await admin.query(`ALTER USER "${cfg.user}" WITH PASSWORD ${admin.escapeLiteral(cfg.password)}`);
const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (exists.rowCount === 0) {
  await admin.query(`CREATE DATABASE "${dbName}" ENCODING 'UTF8'`);
  console.log(`>  database created: ${dbName}`);
} else {
  console.log(`>  database already exists: ${dbName}`);
}
await admin.end();

console.log('\n>  running migrations...');
execSync('npm run migrate', { cwd: serverDir, stdio: 'inherit' });

console.log('\n>  running seed...');
execSync('npm run seed', { cwd: serverDir, stdio: 'inherit' });

const c = new pg.Client({ ...cfg, database: dbName });
await c.connect();
const counts = await c.query(`
  SELECT 'users' AS t, count(*)::int AS n FROM users
  UNION ALL SELECT 'rooms', count(*)::int FROM rooms
  UNION ALL SELECT 'reports', count(*)::int FROM reports
  UNION ALL SELECT 'report_comments', count(*)::int FROM report_comments
  UNION ALL SELECT 'report_ratings', count(*)::int FROM report_ratings
  UNION ALL SELECT 'bookings', count(*)::int FROM bookings
  UNION ALL SELECT 'announcements', count(*)::int FROM announcements
  UNION ALL SELECT 'notifications', count(*)::int FROM notifications
  UNION ALL SELECT 'audit_events', count(*)::int FROM audit_events
  UNION ALL SELECT 'schema_migrations', count(*)::int FROM schema_migrations
`);
console.log('\n=== database ready ===');
for (const r of counts.rows) console.log(r.t.padEnd(20) + r.n);
await c.end();
console.log('\nNext: npm run dev');
