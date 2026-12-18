import type { Break, BreakRule } from '@/types/api';

export const TZ = 'Africa/Cairo';
const LOCALE = 'en-GB';

const timeFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

const longDateFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TZ,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

const hourFmt = new Intl.DateTimeFormat('en-US', {
  timeZone: TZ,
  hour: 'numeric',
  hourCycle: 'h23',
});

const dayKeyFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

const toDate = (value: string | number | Date) =>
  value instanceof Date ? value : new Date(value);

/** 'HH:mm' in Cairo time. */
export function formatTime(value: string | number | Date): string {
  return timeFmt.format(toDate(value));
}

/** For example 'Friday, 18 December 2026' in Cairo time. */
export function formatLongDate(value: string | number | Date): string {
  return longDateFmt.format(toDate(value));
}

/** 'YYYY-MM-DD' of the Cairo day. */
export function cairoDayKey(value: string | number | Date): string {
  return dayKeyFmt.format(toDate(value));
}

/** Hour of day (0-23) in Cairo. */
export function cairoHour(value: string | number | Date): number {
  return Number(hourFmt.format(toDate(value))) % 24;
}

export function greetingFor(value: string | number | Date): string {
  const hour = cairoHour(value);
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

const pad = (n: number) => String(n).padStart(2, '0');

/** Milliseconds as HH:MM:SS. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

/** Minutes as '7h 05m', '45m' or '0m'. */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h > 0 ? `${h}h ${pad(m)}m` : `${m}m`;
}

/** Minutes as words, for example '6 hours', '1 hour 30 minutes', '30 minutes'. */
export function minutesInWords(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h} ${h === 1 ? 'hour' : 'hours'}`);
  if (m > 0 || h === 0) parts.push(`${m} ${m === 1 ? 'minute' : 'minutes'}`);
  return parts.join(' ');
}

export const LATE_GRACE_MINUTES = 5;

/** Same rule as the backend: late when clock in is more than 5 minutes after planned start. */
export function isLate(clockIn: string, plannedStart: string): boolean {
  return Date.parse(clockIn) - Date.parse(plannedStart) > LATE_GRACE_MINUTES * 60_000;
}

export interface LiveEntryTimes {
  spanMs: number;
  breakMs: number;
  workedMs: number;
  runningBreak: Break | null;
  runningBreakMs: number;
}

/** Mirrors the backend calcEntry for an open entry, measured up to nowMs (server clock). */
export function liveEntryTimes(clockIn: string, breaks: Break[], nowMs: number): LiveEntryTimes {
  const start = Date.parse(clockIn);
  const spanMs = Math.max(0, nowMs - start);
  let breakMs = 0;
  let runningBreak: Break | null = null;
  for (const b of breaks) {
    if (b.end_at === null) runningBreak = b;
    const bStart = Math.max(Date.parse(b.start_at), start);
    const bEnd = Math.min(b.end_at ? Date.parse(b.end_at) : nowMs, nowMs);
    if (bEnd > bStart) breakMs += bEnd - bStart;
  }
  breakMs = Math.min(breakMs, spanMs);
  return {
    spanMs,
    breakMs,
    workedMs: spanMs - breakMs,
    runningBreak,
    runningBreakMs: runningBreak ? Math.max(0, nowMs - Date.parse(runningBreak.start_at)) : 0,
  };
}

export const BREAK_WARNING_LEAD_MINUTES = 15;

export type BreakRuleStatus =
  | { kind: 'none' }
  | {
      kind: 'warning' | 'ok';
      rule: BreakRule;
      spanMinutes: number;
      takenMinutes: number;
      /** Minutes until the span reaches the rule threshold; 0 or less when it already applies. */
      minutesUntilRule: number;
      /** Break minutes still to take. */
      missingMinutes: number;
    };

/**
 * Same rule as the backend: the required break depends on the total span since clock in
 * (breaks included), not on working time. Picks the strictest rule whose threshold is
 * reached or at most 15 minutes away, and whether enough break has already been taken.
 */
export function breakRuleStatus(
  rules: BreakRule[],
  spanMinutes: number,
  takenMinutes: number,
): BreakRuleStatus {
  const rule = [...rules]
    .sort((a, b) => b.min_work_minutes - a.min_work_minutes)
    .find((r) => spanMinutes >= r.min_work_minutes - BREAK_WARNING_LEAD_MINUTES);
  if (!rule || rule.required_break_minutes <= 0) return { kind: 'none' };
  const missingMinutes = Math.max(0, rule.required_break_minutes - takenMinutes);
  return {
    kind: missingMinutes > 0 ? 'warning' : 'ok',
    rule,
    spanMinutes,
    takenMinutes,
    minutesUntilRule: rule.min_work_minutes - spanMinutes,
    missingMinutes,
  };
}

// Day keys ('YYYY-MM-DD') are Cairo calendar days. Arithmetic on them uses UTC so it is
// independent of the device time zone.
const keyToUtc = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return Date.UTC(y, m - 1, d, 12);
};
const utcToKey = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export function addDaysToKey(key: string, days: number): string {
  return utcToKey(keyToUtc(key) + days * 86_400_000);
}

/** Monday of the (Monday to Sunday) week containing the day key. */
export function weekStartKey(key: string): string {
  const weekday = new Date(keyToUtc(key)).getUTCDay(); // 0 = Sunday
  return addDaysToKey(key, -((weekday + 6) % 7));
}

const keyLongFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  weekday: 'long',
  day: 'numeric',
  month: 'short',
});

const keyShortFmt = new Intl.DateTimeFormat(LOCALE, {
  timeZone: 'UTC',
  day: 'numeric',
  month: 'short',
});

/** For example 'Friday 18 Dec'. */
export function formatDayKey(key: string): string {
  return keyLongFmt.format(keyToUtc(key)).replace(',', '');
}

/** For example '18 Dec'. */
export function formatShortDayKey(key: string): string {
  return keyShortFmt.format(keyToUtc(key));
}

/** 'Today', 'Tomorrow', 'Yesterday', otherwise weekday and date. */
export function relativeDayLabel(key: string, todayKey: string): string {
  if (key === todayKey) return 'Today';
  if (key === addDaysToKey(todayKey, 1)) return 'Tomorrow';
  if (key === addDaysToKey(todayKey, -1)) return 'Yesterday';
  return formatDayKey(key);
}

/** Minutes between two ISO timestamps, never negative. */
export function minutesBetween(start: string, end: string): number {
  return Math.max(0, Math.floor((Date.parse(end) - Date.parse(start)) / 60_000));
}
