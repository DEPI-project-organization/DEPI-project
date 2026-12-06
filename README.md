# University Services Portal

A full-stack web application that gives students a single place to handle everything they need from their university: submitting service requests, booking study rooms, following announcements, and tracking the status of every request until it is resolved.

Built as a team project for the Digital Egypt Pioneers Initiative (DEPI).

---

## The Problem

University services are usually scattered across offices, paper forms and WhatsApp groups. A student who needs a broken lab device fixed, a transcript issued or a study room booked has no idea where their request stands, and staff have no organized way to receive, assign and answer those requests.

This portal puts the whole cycle in one place, for both sides.

---

## Features

### Student side
- **Secure accounts** - registration and login with hashed passwords and JWT sessions.
- **Service requests (reports)** - submit a request with a category, description and optional attachment, then follow it through every stage: `new`, `in_progress`, `done` (with a rating), or `rejected` (with the reason).
- **Room booking** - browse available rooms with their capacity and facilities, book a time slot, and manage or cancel upcoming bookings.
- **Announcements** - a feed of university announcements, filterable and searchable.
- **Notifications** - in-app notifications with an unread counter whenever a request changes status or a booking is confirmed.
- **Profile** - view and update personal details and change the password.

### Admin side
- **Dashboard** - an overview of open requests, bookings and activity.
- **Request management** - review incoming reports, move them through statuses, reject with a written reason, and see the student's rating once resolved.
- **Booking management** - approve, review and manage all room bookings.
- **Announcement management** - publish, edit and archive announcements.
- **User and profile management** - manage student accounts and admin profile settings.

### Cross-cutting
- **Role-based access control** - separate student and admin areas, protected on both the client and the server.
- **Light and dark theme** - a per-role theme with a toggle that persists between visits.
- **Validation everywhere** - the same rules run in the browser for instant feedback and on the server as the real guard.
- **Rate limiting and security headers** - login attempts and API traffic are throttled.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React (Vite), React Router, Context API for auth and theme |
| Styling | Tailwind CSS with design tokens for light and dark modes |
| Backend | Node.js, Express 5 |
| Database | PostgreSQL |
| Auth | JWT, bcrypt password hashing |
| Validation | Shared validation rules on client and server |
| Testing | Node's built-in test runner |

---

## Project Structure

```
.
├── client/                     React frontend
│   └── src/
│       ├── components/
│       │   ├── auth/           Route guards
│       │   ├── layout/         Sidebars, layouts, notification bell
│       │   └── ui/             Reusable UI primitives
│       ├── context/            Auth context
│       ├── hooks/              Reusable data and form hooks
│       ├── pages/
│       │   ├── auth/           Login and register
│       │   ├── student/        Student dashboard, reports, bookings, profile
│       │   └── admin/          Admin dashboard, management pages
│       ├── services/           API clients per domain
│       └── utils/              Helpers, validation, formatting
│
└── server/                     Express API
    ├── database/
    │   ├── migrations/         Versioned SQL migrations
    │   └── seeds/              Demo data
    ├── src/
    │   ├── config/             Environment and database setup
    │   ├── controllers/        Request handlers
    │   ├── middleware/         Auth, validation, error handling
    │   ├── routes/             Route definitions
    │   ├── services/           Business logic
    │   ├── utils/              Shared helpers
    │   └── validators/         Server-side validation rules
    └── tests/                  API tests
```

---

## Getting Started

### Requirements
- Node.js 20 or newer
- PostgreSQL 14 or newer

### 1. Backend

```bash
cd server
npm install
cp .env.example .env
```

Fill in `.env` with your own values (database URL, JWT secret, ports). The server validates every required variable at startup and refuses to boot if one is missing.

Create the database:

```sql
CREATE USER portal_user WITH PASSWORD 'your_password';
CREATE DATABASE university_portal OWNER portal_user;
```

Run the migrations and the demo seed data:

```bash
npm run migrate
npm run seed
```

Start the API:

```bash
npm run dev
```

### 2. Frontend

```bash
cd client
npm install
npm run dev
```

The app runs on `http://localhost:5173` and talks to the API on `http://localhost:5000`.

### 3. Demo accounts

The seed script creates a demo student and a demo admin. Their passwords come from `SEED_STUDENT_PASSWORD` and `SEED_ADMIN_PASSWORD` in your `.env`, and are never stored in the repository.

---

## Database

The schema is managed through versioned SQL migrations rather than a manual import. Each migration runs inside its own transaction and is tracked in a `schema_migrations` table, so running `npm run migrate` repeatedly is safe and only applies what is still pending.

Core entities: `users`, `reports`, `report_categories`, `rooms`, `bookings`, `announcements`, `notifications`.

---

## Security

- Passwords are hashed with bcrypt and never returned by the API.
- Authentication uses signed JWTs with an expiry; protected routes verify the token and the user's role.
- Every input is validated on the server, not just in the browser.
- Login and general API traffic are rate limited.
- Secrets live in `.env`, which is excluded from version control.

---

## Testing

```bash
cd server
npm test
```

---

## Team

| Member | Contribution |
| --- | --- |
| Zeinab Mahmoud | Team lead - project architecture, authentication, layouts, student dashboard, notifications, backend |
| Tasneem | UI component library, authentication pages, API service layer |
| Mirna | Report submission and validation, profiles |
| Rana | Announcements, report listing, filtering and search |
| Shorouk | Admin pages, admin layout, rejection flow |
| Nermeen | Room booking flow |

---

## Roadmap

Ideas we would take further with more time:

- **Real-time updates** - push notifications over WebSockets instead of polling.
- **File attachments** - upload documents and photos with a request, stored and served securely.
- **Email notifications** - a message to the student whenever their request changes status.
- **Analytics for admins** - average resolution time per category, busiest rooms, staff workload.
- **Mobile app** - a React Native client sharing the same API.
- **Arabic and English** - full right-to-left support and a language switch.
- **Single sign-on** - logging in with the university's own student accounts.
- **Accessibility** - a full audit against WCAG guidelines.

---

## License

Developed for educational purposes as part of the Digital Egypt Pioneers Initiative (DEPI).
