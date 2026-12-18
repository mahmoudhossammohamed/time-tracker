import { DateTime } from 'luxon';

export const TZ = 'Africa/Cairo';
const DAY_KEY = 'yyyy-MM-dd';
const LOCAL_INPUT = "yyyy-MM-dd'T'HH:mm";
const LATE_GRACE_MINUTES = 5;

const cairo = (iso: string) => DateTime.fromISO(iso, { zone: TZ });
const nowCairo = () => DateTime.now().setZone(TZ);

/** 'HH:mm' in Cairo. */
export function formatTime(iso: string): string {
  return cairo(iso).toFormat('HH:mm');
}

/** 'Fri, 18 Dec 2026' in Cairo. */
export function formatDate(iso: string): string {
  return cairo(iso).toFormat('ccc, d LLL yyyy');
}

/** 'Fri 18 Dec' in Cairo. */
export function formatShortDate(iso: string): string {
  return cairo(iso).toFormat('ccc d LLL');
}

/** '18 Dec 2026, 09:30' in Cairo. */
export function formatDateTime(iso: string): string {
  return cairo(iso).toFormat('d LLL yyyy, HH:mm');
}

/** '18 Dec 2026' for a 'YYYY-MM-DD' key. */
export function formatDayKey(key: string): string {
  return DateTime.fromISO(key, { zone: TZ }).toFormat('d LLL yyyy');
}

/** 452 -> '7h 32m'. */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  return `${Math.floor(total / 60)}h ${total % 60}m`;
}

/** Milliseconds -> 'H:MM:SS', for live counters. */
export function formatElapsed(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

/** Today in Cairo as 'YYYY-MM-DD'. */
export function todayKey(): string {
  return nowCairo().toFormat(DAY_KEY);
}

export function addDaysToKey(key: string, days: number): string {
  return DateTime.fromISO(key, { zone: TZ }).plus({ days }).toFormat(DAY_KEY);
}

/** Monday of the current Cairo week as 'YYYY-MM-DD'. */
export function weekStartKey(): string {
  return nowCairo().startOf('week').toFormat(DAY_KEY);
}

/** Monday of the Cairo week containing the instant. */
export function weekStartKeyOf(iso: string): string {
  return cairo(iso).startOf('week').toFormat(DAY_KEY);
}

export function addHoursToIso(iso: string, hours: number): string {
  return cairo(iso).plus({ hours }).toISO() ?? iso;
}

export function isSameCairoDay(a: string, b: string): boolean {
  return cairo(a).hasSame(cairo(b), 'day');
}

export function isTodayCairo(iso: string): boolean {
  return cairo(iso).hasSame(nowCairo(), 'day');
}

/** ISO instant -> value for <input type="datetime-local"> in Cairo time. */
export function isoToLocalInput(iso: string): string {
  return cairo(iso).toFormat(LOCAL_INPUT);
}

/** <input type="datetime-local"> value read as Cairo time -> ISO with offset, e.g. '2026-12-18T09:00:00+02:00'. */
export function localInputToIso(value: string): string | null {
  if (!value) return null;
  const dt = DateTime.fromISO(value, { zone: TZ });
  return dt.isValid ? dt.toISO({ suppressMilliseconds: true }) : null;
}

/** Same rule as the backend: more than 5 minutes after the planned start. */
export function isLate(clockIn: string, plannedStart: string | null | undefined): boolean {
  if (!plannedStart) return false;
  return Date.parse(clockIn) - Date.parse(plannedStart) > LATE_GRACE_MINUTES * 60_000;
}
