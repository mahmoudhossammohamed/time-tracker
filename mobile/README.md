# Time Tracker (mobile)

The employee app for Time Tracker. Employees clock in and out, take breaks, see their upcoming
shifts, review their time history and check their profile. It talks to the Time Tracker backend
(`../backend`) over its REST API.

## Stack

- [Expo](https://expo.dev) SDK 58 with [expo-router](https://docs.expo.dev/router/introduction/) (file based routing)
- React Native 0.88 and React 19, also runs on the web via react-native-web
- TypeScript
- [TanStack Query](https://tanstack.com/query) for data fetching and caching
- expo-secure-store for the session tokens (localStorage on web)

## Install

```bash
cd mobile
npm install
```

## Configuration

The app reads one environment variable:

| Variable              | Default                 | Meaning                     |
| --------------------- | ----------------------- | --------------------------- |
| `EXPO_PUBLIC_API_URL` | `http://localhost:3000` | Base URL of the backend API |

Put it in `mobile/.env` (see `.env.example`), for example:

```bash
EXPO_PUBLIC_API_URL=http://192.168.1.10:3000
```

`localhost` only works for the web build and simulators on the same computer. A physical phone
needs the LAN IP of the computer that runs the backend, for example `http://192.168.1.10:3000`,
and the phone and the computer must be on the same Wi-Fi network. Restart Expo after changing the
variable.

## Run

Start the backend first, then:

```bash
npx expo start
```

- Press `w` to open the app in the browser.
- Scan the QR code with the Expo Go app (Android) or the camera (iOS) to open it on a phone.

## Test credentials

The backend seed script creates two demo users. Both use the password `Passw0rd!123`.

| Email                        | Role     | Use                         |
| ---------------------------- | -------- | --------------------------- |
| `employee@timetracker.test`  | employee | Log in to the mobile app    |
| `admin@timetracker.test`     | admin    | Meant for the admin web app |

Only the employee account is meant for the mobile app.

## Features

- **Login, register, forgot password**: email and password auth; the session is kept on the device
  and refreshed automatically.
- **Clock**: a big clock in / clock out button with a live timer, start and end breaks, today's
  planned shift, a summary after clocking out, and the break rules with a warning when the time
  since clock in (breaks included) is close to or past a threshold and not enough break was taken.
- **Shifts**: shifts from today to 14 days ahead, grouped by day (Today, Tomorrow, then weekday and
  date, Cairo time) with time, duration and location. Today's shifts are highlighted.
- **History**: your time entries with a Day | Week switch.
  - Day: entries grouped by day, newest first, with clock in and out, worked and break time,
    status, and Late, Overtime and Break short flags. Corrected entries show the correction note.
  - Week: Monday to Sunday cards with totals (worked, break, overtime, days worked, late days);
    tap a week to list its entries.
  - Loads 20 entries at a time with a "Load more" button.
- **Profile**: avatar (or initials), name, email, role, weekly target hours, log out with a
  confirmation, and the app version.
- Every list supports pull to refresh and has loading skeletons, empty states and error states with
  retry.

All dates and times are shown in the Africa/Cairo time zone, matching the backend.

## Project structure

```
mobile/
├── app.json                 Expo config
├── assets/                  Icons and splash images
└── src/
    ├── app/                 Screens (expo-router)
    │   ├── _layout.tsx      Providers and auth redirect
    │   ├── (auth)/          Login, register, forgot password
    │   └── (tabs)/          Clock (index), Shifts, History, Profile
    ├── auth/                AuthProvider: session storage, login, logout, token refresh
    ├── components/          Shared UI (Button, Card, Badge, Skeleton, states, Toast, ...)
    │   ├── clock/           Clock tab cards
    │   └── history/         History entry row and week card
    ├── hooks/               Data and helper hooks (current entry, history paging, ...)
    ├── lib/                 API wrapper, query client, storage, time and validation helpers
    ├── types/               API response types
    └── theme.ts             Colors, spacing, typography and layout constants
```

## Checks

```bash
npx tsc --noEmit
```
