# Time Tracker backend

This is the Fastify REST API. It sits between the apps and Supabase. It verifies every token,
checks roles and ownership, computes the time figures, and performs every write. The database is
read-only for clients. See the [root README](../README.md) for the full setup and the security model.

## Run

Requirements: Node.js 22, plus a Supabase project prepared with [`sql/schema.sql`](sql/schema.sql)
as described in the root README.

```bash
cd backend
npm install
cp .env.example .env    # then fill in every value
npm run seed            # optional: demo users and data
npm run dev             # http://localhost:3000
```

## Environment variables

`src/config.ts` validates these at startup, and the server does not start if any is invalid. An
empty line such as `PORT=` counts as set. Fill in every line, or delete the optional lines to use
their defaults.

| Name | Required |
| --- | --- |
| `SUPABASE_URL` | yes |
| `SUPABASE_PUBLISHABLE_KEY` | yes |
| `SUPABASE_SECRET_KEY` | yes |
| `PORT` | no (default `3000`) |
| `CORS_ORIGIN` | no (comma-separated list, default `http://localhost:5173`) |
| `PASSWORD_RESET_URL` | no (default `http://localhost:5173/reset-password`) |

## Scripts

| Script | Command | What it does |
| --- | --- | --- |
| `dev` | `tsx watch src/server.ts` | Run with reload on change |
| `build` | `tsc` | Compile to `dist/` |
| `start` | `node dist/server.js` | Run the compiled build |
| `typecheck` | `tsc --noEmit` | Type-check only |
| `test` | `vitest run` | Run the unit tests once |
| `seed` | `tsx src/scripts/seed.ts` | Create or refresh the demo users, shifts, entries and breaks |

## Folder layout

```
backend/
├── sql/schema.sql        Tables, indexes, trigger, access token hook, RLS, grants
└── src/
    ├── server.ts         Fastify setup, CORS, multipart (2 MB), error and 404 handlers, routes
    ├── config.ts         Env validation with Zod
    ├── routes/
    │   ├── auth.ts       /auth: register, login, refresh, forgot-password, me, avatar
    │   ├── timeEntries.ts /time-entries: current, clock in/out, breaks, history, corrections
    │   ├── breaks.ts     /breaks: end a break
    │   ├── shifts.ts     /shifts: own shifts, admin week view, create, edit
    │   ├── employees.ts  /employees: admin list
    │   └── reports.ts    /reports: summary and CSV export
    ├── lib/
    │   ├── auth.ts       requireAuth / requireAdmin pre-handlers, role claim
    │   ├── supabase.ts   admin (secret key), anonClient, asUser(token) clients
    │   ├── time.ts       Worked time, breaks, overtime, lateness, Cairo day and week helpers
    │   ├── reports.ts    Per-day overtime and report aggregation
    │   ├── csv.ts        CSV cells with formula-injection guard
    │   ├── images.ts     Magic-byte detection for JPEG, PNG and WEBP
    │   ├── schemas.ts    Shared Zod schemas (ids, dates, pagination)
    │   ├── errors.ts     HttpError and Postgres error mapping
    │   └── *.test.ts     Unit tests
    └── scripts/seed.ts   Demo data
```

## Route reference

Send `Authorization: Bearer <accessToken>` to every route except `GET /health` and `POST /auth/*`
(`/auth/me` also needs it). "Any user" includes admins. Times are ISO 8601 UTC, and day parameters
use the format `YYYY-MM-DD` (Cairo day).

| Method | Path | Who | Input | Success |
| --- | --- | --- | --- | --- |
| GET | `/health` | Public | none | `200 { ok: true }` |
| POST | `/auth/register` | Public | `{ name, email, password }` (8 to 72 characters) | `201 { user, session }`. `session` is `null` if email confirmation is on |
| POST | `/auth/login` | Public | `{ email, password }` | `200 { user, session }` |
| POST | `/auth/refresh` | Public | `{ refreshToken }` | `200 { session }` |
| POST | `/auth/forgot-password` | Public | `{ email }` | `200 { message }`, the same for unknown emails |
| GET | `/auth/me` | Any user | none | `200` profile + `email`, `avatar_url` |
| POST | `/auth/me/avatar` | Any user | multipart field `file` (JPEG, PNG or WEBP, at most 2 MB) | `200` profile + `avatar_url` |
| GET | `/time-entries/current` | Any user | none | `200 { server_time, entry, shift, today_shifts, break_rules }` |
| POST | `/time-entries/clock-in` | Any user | none | `201` entry + `shift`, `is_late` |
| POST | `/time-entries/clock-out` | Any user | none | `200` entry + `summary`, `break_warning` |
| POST | `/time-entries/:id/breaks` | Owner | none | `201` break |
| PATCH | `/breaks/:id/end` | Owner | none | `200` break |
| GET | `/time-entries/my` | Any user | query `from`, `to`, `status`, `page`, `page_size` (at most 50) | `200 { items, page, page_size, total }` |
| GET | `/time-entries` | Admin | same as `/my` plus `user_id` | `200 { items, page, page_size, total }` |
| PATCH | `/time-entries/:id` | Admin | `{ clock_in?, clock_out?, note }` | `200` corrected entry |
| PATCH | `/time-entries/:id/approve` | Admin | none | `200` approved entry |
| GET | `/shifts/my` | Any user | query `from`, `to` (default: today to +14 days) | `200` shifts |
| GET | `/shifts` | Admin | query `week_start`, `user_id` | `200` shifts of that Monday-to-Sunday week + `profile.name` |
| POST | `/shifts` | Admin | `{ user_id, planned_start, planned_end, location }` | `201` shift |
| PATCH | `/shifts/:id` | Admin | `{ planned_start?, planned_end?, location?, cancelled? }` | `200` shift |
| GET | `/employees` | Admin | none | `200 [{ id, name, role, weekly_target_hours }]` |
| GET | `/reports/summary` | Admin | query `from`, `to` (at most 93 days), `user_id` | `200 { from, to, totals, per_employee }` |
| GET | `/reports/export` | Admin | same as summary | `200 { url, filename, expires_in: 600, rows }` |

Item lists of entries include the computed fields `span_minutes`, `break_minutes`,
`worked_minutes`, `required_break_minutes`, `break_shortfall_minutes` and `overtime_minutes`.
`/time-entries/my` also returns `is_late`.

### Clock in

`POST /time-entries/clock-in` needs no body. If you send `Content-Type: application/json`, send `{}`.
The entry links to a matching shift when one exists (see the business rules in the root README).

```json
201
{
  "id": "6f1c2e0a-…",
  "user_id": "b7d4…",
  "shift_id": "0c9a…",
  "clock_in": "2026-12-17T07:02:11.204+00:00",
  "clock_out": null,
  "status": "pending",
  "corrected_by": null,
  "correction_note": null,
  "shift": {
    "id": "0c9a…", "user_id": "b7d4…", "location": "Main Office", "cancelled": false,
    "planned_start": "2026-12-17T07:00:00+00:00", "planned_end": "2026-12-17T15:00:00+00:00"
  },
  "is_late": false
}
```

`shift` and `is_late` are `null` when no shift matched. A second clock-in returns
`409 You are already clocked in`.

### Clock out

`POST /time-entries/clock-out` needs no body. It closes the open entry and ends a running break.

```json
200
{
  "id": "6f1c2e0a-…",
  "clock_in": "2026-12-17T07:02:11.204+00:00",
  "clock_out": "2026-12-17T15:05:00.000+00:00",
  "status": "pending",
  "…": "other entry columns",
  "summary": {
    "span_minutes": 482,
    "break_minutes": 30,
    "worked_minutes": 452,
    "required_break_minutes": 30,
    "break_shortfall_minutes": 0,
    "overtime_minutes": 0
  },
  "break_warning": null
}
```

`break_warning` is `"Required break not fully taken"` when `break_shortfall_minutes > 0`. If the
user is not clocked in, the route returns `409 You are not clocked in`.

### Breaks

`POST /time-entries/:id/breaks` starts a break on the caller's own open entry:

```json
201
{ "id": "a41e…", "time_entry_id": "6f1c2e0a-…", "start_at": "2026-12-17T11:00:00.000+00:00", "end_at": null }
```

`PATCH /breaks/:id/end` ends it and returns the same object with `end_at` set.

Errors:
- Another user's entry or break returns `404`.
- A closed entry returns `409 Clock in first`.
- A second running break returns `409` (unique index).
- A break that has already ended returns `409 Break already ended`.

### Correction (admin)

```http
PATCH /time-entries/6f1c2e0a-…
Content-Type: application/json

{ "clock_out": "2026-12-17T15:00:00Z", "note": "Forgot to clock out, corrected from timesheet" }
```

```json
200
{
  "id": "6f1c2e0a-…",
  "clock_in": "2026-12-17T07:02:11.204+00:00",
  "clock_out": "2026-12-17T15:00:00+00:00",
  "status": "corrected",
  "corrected_by": "<admin id>",
  "correction_note": "Forgot to clock out, corrected from timesheet",
  "…": "other entry columns"
}
```

Rules:
- Send at least one of `clock_in` or `clock_out`. Both must be ISO datetimes with an offset or `Z`.
- `note` is 3 to 500 characters.
- `clock_out` must be after `clock_in` and not in the future. A violation returns `400`.
- The corrected times must not overlap another entry of the same user. A violation returns `409`.

## Error format

Every error uses the same body:

```json
{ "statusCode": 409, "error": "Conflict", "message": "You are already clocked in" }
```

| Source | Status | Message |
| --- | --- | --- |
| Zod validation | 400 | `path: problem` items joined by `; ` |
| Missing or invalid token | 401 | `Please log in` / `Session expired, please log in again` |
| Employee on an admin route | 403 | `Admins only` |
| Unknown route, or another user's record | 404 | `Route not found` / `… not found` |
| Postgres `23505` (unique index) | 409 | `Conflict, this record already exists or is already in progress` |
| Postgres `23503` / `23514` / `22P02` | 400 | Referenced record does not exist / Value violates a rule / Invalid id |
| Avatar larger than 2 MB | 413 | `File too large` |
| Anything else | 500 | `Something went wrong` (details only in the server log) |

## Tests

- The tests use Vitest with its default configuration. Run them with `npm test`.
- Test files sit next to the code they test, in `src/lib/*.test.ts`. They are pure unit tests of
  the business logic, so they need no Supabase project, no network and no `.env`.

| File | Covers |
| --- | --- |
| `time.test.ts` | `calcEntry`, `isLate` and `startOfWeekCairo` |
| `reports.test.ts` | `aggregate` |
| `csv.test.ts` | `csvCell` |
| `images.test.ts` | `detectImageType` |

What `time.test.ts` covers:
- `calcEntry`: worked and break minutes, running breaks, breaks that are clipped to the entry, the
  360-minute break threshold, and daily overtime.
- `isLate`: the 5-minute grace period.
- `startOfWeekCairo`: weeks start on Monday in Cairo time.

What `reports.test.ts` covers:
- `aggregate`: daily overtime across two entries on the same Cairo day, no overtime carried across
  days, late and missed-break counts, and sorting by name.

What `csv.test.ts` covers:
- `csvCell`: quoting, escaped quotes, empty values, and the formula-injection guard.

What `images.test.ts` covers:
- `detectImageType`: magic bytes for JPEG, PNG and WEBP, and rejection of other content.

The routes are not covered by automated tests. They are thin wrappers around these functions and
Supabase queries.
