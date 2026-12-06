# University Services Portal — Backend

Backend foundation for the University Services Portal (Express + PostgreSQL).

## Required Software

- Node.js 20+ (tested on Node 24)
- npm 10+
- PostgreSQL 14+

## Installation

```bash
cd server
npm install
```

## Environment Setup

```bash
cp .env.example .env
```

Edit `.env` and set real values:

| Variable | Description | Example |
| --- | --- | --- |
| `PORT` | Server port | `5000` |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://user:password@localhost:5432/university_portal` |
| `JWT_SECRET` | Secret used to sign JWT tokens | long random string |
| `JWT_EXPIRES_IN` | Token lifetime | `7d` |
| `CLIENT_URL` | Frontend origin allowed by CORS | `http://localhost:5173` |
| `SEED_STUDENT_PASSWORD` | Password assigned to the demo student account by `npm run seed` | placeholder only — set your own |
| `SEED_ADMIN_PASSWORD` | Password assigned to the demo admin account by `npm run seed` | placeholder only — set your own |

Never commit `.env`. All required variables are validated at startup; the server refuses to boot with missing values.

`SEED_STUDENT_PASSWORD` and `SEED_ADMIN_PASSWORD` are only consumed by the seed script (`npm run seed`). They are not printed by the server and must not be hardcoded anywhere in the codebase.

## PostgreSQL Database Creation

```sql
CREATE USER portal_user WITH PASSWORD 'your_password';
CREATE DATABASE university_portal OWNER portal_user;
```

Then set `DATABASE_URL` accordingly:

```
DATABASE_URL=postgresql://portal_user:your_password@localhost:5432/university_portal
```

## Migration Commands

```bash
npm run migrate
```

- Reads `database/migrations/*.sql` in filename order.
- Tracks applied versions in the `schema_migrations` table.
- Runs each pending migration inside its own transaction (failed migrations roll back).
- Safe to run repeatedly; already-applied migrations are skipped.

## Seed Commands

```bash
npm run seed
```

Creates (idempotently — safe to re-run):

- Test accounts (below). Their passwords are taken from `SEED_STUDENT_PASSWORD` and `SEED_ADMIN_PASSWORD` in `.env` — the seed script fails if either is missing.
- 3 rooms with different capacities/features.
- Sample reports covering all statuses (`new`, `in_progress`, `done` + rating, `rejected` + reason).
- Sample bookings covering all statuses.
- Sample announcements covering all kinds and statuses.
- Sample notifications for the student.

## Server Startup

```bash
npm start        # production (node src/index.js)
npm run dev      # development (node --watch src/index.js)
npm test         # backend test suite (node --test)
```

Base API URL: `http://localhost:5000/api`

Health check: `GET /api/health` (verifies server + database connectivity, returns 503 if the database is unreachable).

Uploaded report images are served from: `http://localhost:5000/uploads/<filename>`

## Database Structure

| Table | Purpose | Key constraints |
| --- | --- | --- |
| `users` | Student/admin accounts | unique `email`; `role` in (`student`,`admin`); password stored as bcrypt hash only |
| `rooms` | Bookable rooms | unique `name`; `capacity > 0` |
| `reports` | Maintenance/facility reports | FK `user_id` → `users` (RESTRICT); `type` in (`electricity`,`ac`,`furniture`,`internet`); `status` in (`new`,`in_progress`,`done`,`rejected`) |
| `report_comments` | Comments on reports | FK `report_id` → `reports` (CASCADE); FK `user_id` → `users` (RESTRICT) |
| `report_ratings` | Student ratings (1–5) | unique (`report_id`,`user_id`) — one rating per report; `stars` between 1 and 5 |
| `bookings` | Room reservations | FK `room_id` → `rooms` (RESTRICT); FK `user_id` → `users` (RESTRICT); `status` in (`pending`,`approved`,`rejected`,`cancelled`); `end_time > start_time` |
| `announcements` | Events, decisions, lost & found | FK `user_id` → `users` (RESTRICT); `kind` in (`event`,`decision`,`lost`,`found`); `status` in (`pending`,`approved`,`rejected`) |
| `notifications` | Per-user notifications | FK `user_id` → `users` (CASCADE); `is_read` boolean |
| `schema_migrations` | Migration bookkeeping | unique `version` |

Relationships:

- `users 1—N reports`, `users 1—N report_comments`, `users 1—N report_ratings`
- `reports 1—N report_comments`, `reports 1—1 report_ratings` (per user)
- `users 1—N bookings`, `rooms 1—N bookings`
- `users 1—N announcements`, `users 1—N notifications`

`ON DELETE` behavior: user-owned records use `RESTRICT` (admin must reassign/delete children first) except notifications and report comments/ratings which cascade with their parent where appropriate. Uploaded images are never deleted automatically.

Indexes are created on all foreign keys and frequently filtered columns (`status`, `kind`, `role`, `room_id + date`, `user_id + is_read`).

## Test Accounts

| Role | Email |
| --- | --- |
| Student | `student@university.com` |
| Administrator | `admin@university.com` |

Passwords for these accounts are **not fixed in this repository**. They are read from the `SEED_STUDENT_PASSWORD` and `SEED_ADMIN_PASSWORD` variables in `server/.env` at seed time (`npm run seed`). To find the current password for a demo account, check your local `.env` — never commit it, and do not treat any previously documented password as guaranteed.

## Project Layout

```
server/
  src/
    config/        # env validation, pg pool
    controllers/   # request handlers
    middleware/    # auth, upload, logging, errors
    routes/        # API route definitions
    services/      # business/data access logic
    validators/    # reusable validation helpers
    utils/         # ApiError, response helpers, password hashing
    uploads/       # uploaded report images (git-ignored)
    app.js         # express app factory
    index.js       # server bootstrap
  database/
    migrations/    # versioned .sql files
    seeds/         # idempotent seed script
  .env.example
  package.json
  README.md
```
