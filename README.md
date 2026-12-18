# Time Tracker

Time Tracker records working time for shift-based staff. Employees clock in and out and take breaks
from a mobile app. Admins plan shifts, correct and approve entries, and export reports. All business
logic and every write go through one REST API in front of a Supabase project. Supabase provides
Postgres, Auth and Storage.

| App | Folder | For |
| --- | --- | --- |
| Mobile app (Expo / React Native) | [`mobile/`](mobile/) | Employees: clock, breaks, shifts, history, profile |
| Backend API (Fastify) | [`backend/`](backend/) | All business rules, auth checks and writes |
| Admin dashboard (React + Vite) | [`dashboard/`](dashboard/) | Admins: live overview, time entries, shifts, reports, password reset |

## Architecture

```mermaid
flowchart LR
  M[Mobile app<br/>Expo] -->|HTTPS + Bearer JWT| API[Backend API<br/>Fastify]
  D[Admin dashboard<br/>React + Vite] -->|HTTPS + Bearer JWT| API
  API -->|user token: reads under RLS| SB[(Supabase<br/>Postgres, Auth, Storage)]
  API -->|secret key: writes after own checks| SB
  D -.->|reset password page only: publishable key| SB
```

- **Mobile app**: the employee user interface. It keeps the session on the device and calls only the API.
- **Admin dashboard**: the admin user interface. Only admins can sign in; an employee account is
  rejected at login. All data goes through the API. The one exception is the public
  `/reset-password` page, which uses the Supabase publishable key to set the new password from a
  recovery link.
  - **Dashboard** (`/`): KPIs for the current week (clocked in now, hours, overtime, late arrivals,
    pending approvals), a live list of who is clocked in with running timers, and hours per
    employee. The data refreshes every 30 seconds.
  - **Time Entries** (`/time-entries`): all entries, filtered by employee, date range and status,
    with pagination and late and overtime flags. Admins correct an entry's clock in and clock out
    (a 3 to 500 character note is required) and approve closed, pending entries.
  - **Shifts** (`/shifts`): a weekly planner from Monday to Sunday, one row per employee. Admins
    create, edit, cancel and restore shifts.
  - **Reports** (`/reports`): totals and a per-employee table for a date range of up to 93 days,
    optionally for one employee, with **Export CSV**.
  - **Forgot password** (`/forgot-password`) sends the reset email through the API, and
    **reset password** (`/reset-password`) lets the user choose a new password.
- **Backend API**: validates input, verifies tokens, checks roles and ownership, computes worked time,
  overtime, lateness and breaks, and is the only component that writes data.
- **Supabase**: stores the data, issues JWTs with the role claim, enforces read-only row level
  security, and keeps avatars and CSV exports in private buckets.

## Tech stack

- **Backend:** Node.js 22, TypeScript, Fastify 5, Zod 4, Luxon, `@supabase/supabase-js`, Vitest, tsx
- **Mobile:** Expo SDK 58, expo-router, React Native 0.88, React 19, TanStack Query, expo-secure-store
- **Dashboard:** React 19, Vite 8, TypeScript, Tailwind CSS 4, TanStack Query, React Router 7,
  Luxon, Sonner, `@supabase/supabase-js` (reset password page only)
- **Platform:** Supabase (Postgres, Auth with a custom access token hook, Storage)

## Setup from a fresh clone

You need Node.js 22 with npm and a Supabase account.

1. **Create a Supabase project** in the Supabase dashboard.
2. **Create the schema.** Open the SQL Editor, paste [`backend/sql/schema.sql`](backend/sql/schema.sql)
   and run it once.
3. **Do the manual steps** listed at the end of that file:
   1. Authentication > Hooks > Custom Access Token: choose `custom_access_token_hook`.
   2. Storage: create two **private** buckets named `avatars` and `exports`.
   3. Authentication: turn off email confirmation for easier testing.
   4. To make an admin by hand, set `profiles.role` to `admin` in the Table Editor, then log in again.
      The seed script in step 7 does this for the demo admin.
4. **Get the API keys.** In Project Settings > API Keys, copy the **publishable** key and the
   **secret** key. You also need the project URL (`https://<project-ref>.supabase.co`).
5. **Create the env files.** Copy each `.env.example` to `.env` and fill it in.
   - `backend/.env`. Fill in **every** line. An empty value counts as set and fails validation at
     startup, so a blank `PASSWORD_RESET_URL=` line stops the server.
     ```bash
     SUPABASE_URL=https://<project-ref>.supabase.co
     SUPABASE_PUBLISHABLE_KEY=<publishable key>
     SUPABASE_SECRET_KEY=<secret key>
     PORT=3000
     CORS_ORIGIN=http://localhost:5173,http://localhost:8081
     PASSWORD_RESET_URL=http://localhost:5173/reset-password
     ```
     `CORS_ORIGIN` is a comma-separated list: `5173` is the dashboard (Vite), `8081` is the mobile
     app running in a web browser.
   - `mobile/.env`: `EXPO_PUBLIC_API_URL=http://localhost:3000`. A physical phone needs the
     computer's LAN IP instead, for example `http://192.168.1.10:3000`.
   - `dashboard/.env`:
     ```bash
     VITE_API_URL=http://localhost:3000
     VITE_SUPABASE_URL=https://<project-ref>.supabase.co
     VITE_SUPABASE_PUBLISHABLE_KEY=<publishable key>
     ```
     Both Supabase values are public. The `/reset-password` page needs them; without them it shows
     "Password reset is not configured". Never put the secret key here.
6. **Set the password reset redirect.** In Supabase, add `http://localhost:5173/reset-password`
   under Authentication > URL Configuration (Redirect URLs). Reset emails link to this dashboard
   page.
7. **Seed demo data.**
   ```bash
   cd backend
   npm install
   npm run seed
   ```
   This step creates the demo users and about three weeks of shifts, entries and breaks. You can
   run it again safely: each run replaces the shifts, entries and breaks of the seed users only.
8. **Start the backend.**
   ```bash
   npm run dev        # http://localhost:3000, check with GET /health
   ```
9. **Run the mobile app.** Run `cd mobile`, then `npm install`, then `npx expo start`. Press `w`
   for the web build or scan the QR code with Expo Go. See [`mobile/README.md`](mobile/README.md).
10. **Run the dashboard.** Run `cd dashboard`, then `npm install`, then `npm run dev`. Vite serves
    it on http://localhost:5173. Sign in with the demo admin account. See
    [`dashboard/README.md`](dashboard/README.md).

## Test accounts

These demo accounts are created by `npm run seed`. They all use the password `Passw0rd!123`.

| Email | Role | Use on |
| --- | --- | --- |
| `admin@timetracker.test` | admin | Dashboard |
| `employee@timetracker.test` | employee | Mobile app |

The seed also creates four more employees with the same password: `ahmed@`, `sara@`, `omar@` and
`nour@timetracker.test`. They provide report data. Sara has an open entry that started two hours
before the seed ran.

## Business rules and assumptions

- **Time zone:** all times are stored in UTC (`timestamptz`) and displayed in **Africa/Cairo**.
  Day-based filters (`from`, `to`, `week_start`) are Cairo calendar days.
- **Weeks** start on Monday at 00:00 Cairo time.
- **Worked time** = clock out − clock in − breaks. An open entry counts up to "now". Breaks are
  clipped to the entry. All values are whole minutes, rounded down.
- **Overtime** is calculated per day:
  `max(0, worked minutes that day − weekly_target_hours × 60 / 5)`. A 40-hour target gives
  480 minutes per day. Weekly or monthly overtime is the sum of the daily values. The reports
  group entries by employee and Cairo day before applying the daily target. Single-entry views
  (clock-out summary, `/time-entries/my`) apply the same daily target to that one entry.
- **Late** means clocking in more than 5 minutes after the planned start of the linked shift. An
  entry without a shift is never late.
- **Break rule:** the rules are read from the `break_rules` table. The seeded rule requires 30
  minutes of break once an entry lasts 6 hours (360 minutes). The 6 hours are measured from clock
  in to clock out, breaks included. If several rules apply, the largest required break wins. A
  missing break is flagged (`break_shortfall_minutes`, `break_warning`, `missed_break_count`) and
  never deducted automatically.
- **Shift matching on clock in:** the entry links to the employee's earliest shift that is not
  cancelled, has no time entry yet, starts within the next 3 hours or has already started, and has
  not ended yet.
- **Clocking in without a shift is allowed.** The entry then has `shift_id = null`.
- **One open time entry per user and one running break per entry**, enforced by the partial unique
  indexes `one_open_entry` and `one_open_break`. A violation returns `409`. Clocking out ends a
  running break automatically.
- **Corrections:** a corrected entry needs a note and stores who corrected it. The database
  enforces this with the `corrected_needs_note` check, and the API also requires a 3 to 500
  character note. A corrected time cannot be in the future and cannot overlap another entry of the
  same user.
- **Approval:** only closed, pending entries can be approved. Corrected entries count as already
  reviewed.
- **Shifts:** a shift lasts at most 16 hours and cannot overlap another shift of the same user that
  is not cancelled.
- **Not found instead of forbidden:** an employee who asks for another user's record (a time entry
  or a break) gets `404`, not `403`, so ids reveal nothing. Admin-only routes return `403` to
  employees.
- **Reports** cover closed entries only and at most 93 days per request.

## Security model

- **Roles in the JWT.** The role travels in the access token as the claim `user_role`. The Supabase
  custom access token hook `custom_access_token_hook` adds it. The backend first verifies the token
  with Supabase (`auth.getUser`) and only then reads the claim. Any other value is treated as
  `employee`.
- **Read-only database access for clients.** Row level security is on for every table and has only
  `select` policies: users see their own rows, admins see all rows. Insert, update, delete and
  truncate are revoked from `anon` and `authenticated`. Every write therefore goes through the
  backend. The backend reads with the user's token, so RLS still applies to those reads. It uses
  the secret key only for writes, and only after its own auth and ownership checks.
- **The secret key** exists only in `backend/.env`. It is never sent to a client. The mobile app
  holds only the API URL.
- **Input validation:** every route that takes a body, query or path parameter validates it with
  Zod. The avatar upload checks its file by hand, as described below.
- **One error format** for all errors: `{ "statusCode", "error", "message" }`. Errors at or above
  500 return a generic message. The details go to the server log only.
- **CSV exports** are protected against formula injection. A cell that starts with `=`, `+`, `-`,
  `@`, a tab or a carriage return gets a leading `'`, and every cell is quoted.
- **Avatar uploads** accept only JPEG, PNG and WEBP. The declared content type must match the
  file's magic bytes, and files are limited to 2 MB.
- **Private buckets:** files in the `avatars` and `exports` buckets are shared only through
  short-lived signed URLs. Avatar links last 1 hour and export links last 10 minutes.
- **CORS** is limited to the origins in `CORS_ORIGIN`.
- **Known trade-off:** the role is read from the token. A demoted admin therefore keeps admin
  access until the access token expires, which takes up to about 1 hour with the default Supabase
  JWT expiry.

## API overview

"Any user" means any logged-in user, including admins. All routes except `/health` and the public
`/auth/*` routes need `Authorization: Bearer <accessToken>`. See
[`backend/README.md`](backend/README.md) for request and response examples.

| Method | Path | Who | Purpose |
| --- | --- | --- | --- |
| GET | `/health` | Public | Liveness check |
| POST | `/auth/register` | Public | Create an account (always an employee) |
| POST | `/auth/login` | Public | Log in, returns the profile and tokens |
| POST | `/auth/refresh` | Public (refresh token) | Exchange a refresh token for new tokens |
| POST | `/auth/forgot-password` | Public | Send a reset email (same answer for unknown emails) |
| GET | `/auth/me` | Any user | Own profile with a signed avatar URL |
| POST | `/auth/me/avatar` | Any user | Upload own avatar (multipart field `file`) |
| GET | `/time-entries/current` | Any user | Open entry, matching shift, today's shifts, break rules, server time |
| POST | `/time-entries/clock-in` | Any user | Clock in, linking a matching shift if one exists |
| POST | `/time-entries/clock-out` | Any user | Clock out, returns a summary and a break warning |
| POST | `/time-entries/:id/breaks` | Owner | Start a break on own open entry |
| PATCH | `/breaks/:id/end` | Owner | End own running break |
| GET | `/time-entries/my` | Any user | Own entries, paged, filter by `from`, `to`, `status` |
| GET | `/time-entries` | Admin | All entries, paged, filter by `user_id`, `from`, `to`, `status` |
| PATCH | `/time-entries/:id` | Admin | Correct `clock_in` and/or `clock_out` with a note |
| PATCH | `/time-entries/:id/approve` | Admin | Approve a closed, pending entry |
| GET | `/shifts/my` | Any user | Own shifts (default: today and the next 14 days) |
| GET | `/shifts` | Admin | Shifts of one week (`week_start`, optional `user_id`) |
| POST | `/shifts` | Admin | Create a shift |
| PATCH | `/shifts/:id` | Admin | Edit or cancel a shift |
| GET | `/employees` | Admin | List all profiles |
| GET | `/reports/summary` | Admin | Totals and per-employee figures for a date range |
| GET | `/reports/export` | Admin | Build a CSV in `exports` and return a 10-minute signed URL |

## Project structure

```
time-tracker/
├── .github/workflows/ci.yml   CI: one job per app
├── backend/
│   ├── sql/schema.sql         Database schema, RLS, hooks (run in Supabase)
│   └── src/
│       ├── server.ts          Fastify app, error handler, route registration
│       ├── config.ts          Env validation (Zod)
│       ├── routes/            auth, timeEntries, breaks, shifts, employees, reports
│       ├── lib/               auth, Supabase clients, time and report maths, CSV, images, errors
│       └── scripts/seed.ts    Demo data
├── mobile/                    Expo app (src/app screens, src/lib API client)
└── dashboard/                 React + Vite admin app (src/pages screens, src/lib API client)
```

## Scripts and checks

```bash
cd backend
npm run typecheck   # tsc --noEmit
npm test            # vitest run (unit tests in src/lib/*.test.ts, no database needed)

cd ../mobile
npx tsc --noEmit
```

CI ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)) runs these checks on every push and pull
request. It also runs `npm run lint` and `npm run build` for the dashboard.

## Videos

- Walkthrough video: (link to be added)
- Strength Showcase video (Backend): (link to be added)
