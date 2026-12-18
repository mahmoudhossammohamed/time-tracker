# Time Tracker Admin Dashboard

The web dashboard for administrators of the Time Tracker app. Admins use it to see who is clocked in, review and correct time entries, plan weekly shifts, and run reports with CSV export. It talks to the Time Tracker backend API. All times are shown in Cairo time (`Africa/Cairo`).

## Stack

- React 19 + TypeScript, built with Vite
- Tailwind CSS v4
- TanStack Query (data fetching and caching)
- React Router
- Luxon (time zones and date maths)
- Sonner (toasts)
- `@supabase/supabase-js` (used only by the reset password page)

## Setup

The backend must be running before you start the dashboard (see the backend README).

```bash
npm install
cp .env.example .env
npm run dev
```

The dashboard runs on http://localhost:5173.

Set these three variables in `.env`:

| Variable | Description |
| --- | --- |
| `VITE_API_URL` | Base URL of the backend API, for example `http://localhost:3000` |
| `VITE_SUPABASE_URL` | Your Supabase project URL (public value) |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Your Supabase publishable (anon) key (public value) |

> `CORS_ORIGIN` in the backend `.env` must match the dashboard address (for example `http://localhost:5173`). Otherwise the browser blocks the API calls.

## Login

The backend seed creates a demo admin account:

- Email: `admin@timetracker.test`
- Password: `Passw0rd!123`

## Scripts

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the Vite dev server on port 5173 |
| `npm run build` | Type-check and build for production into `dist/` |
| `npm run lint` | Run ESLint |
| `npm run preview` | Serve the production build locally |

## Features

- **Login and forgot password**
  - Admin sign-in with automatic token refresh.
  - Forgot password sends a reset link by email.
- **Reset password** (`/reset-password`, public)
  - The landing page for Supabase recovery links.
  - It validates the link, then lets the user choose a new password (at least 8 characters, entered twice).
- **Dashboard** (`/`)
  - Who is clocked in right now.
  - KPIs for the week.
  - Hours per employee.
  - Entries waiting for review.
- **Time entries** (`/time-entries`)
  - Filter by employee, date range and status, with pagination.
  - Approve or correct entries.
  - Late and overtime are flagged.
- **Shifts** (`/shifts`): a weekly planner, Monday to Sunday.
  - One row per employee and one column per day, plus planned hours for the week.
  - Click an empty cell to add a shift, or click a shift to edit, cancel or restore it.
  - Overlaps and other errors from the backend are shown in the dialog.
- **Reports** (`/reports`)
  - Pick a date range (up to 93 days) using the quick ranges or your own dates, and optionally an employee.
  - KPI totals and a sortable table per employee.
  - Export CSV downloads the report.

## Folder structure

```
src/
  auth/         Auth context, session handling and route guards
  components/   Reusable UI (ui/), layout and page-specific components
  hooks/        TanStack Query hooks per API resource
  lib/          API client, time helpers (Cairo), types, Supabase client
  pages/        One component per route
  App.tsx       Routes
  main.tsx      App bootstrap (QueryClient, router)
```
