import { DateTime } from 'luxon';

export const TZ = 'Africa/Cairo';

export interface BreakLike {
  start_at: string;
  end_at: string | null;
}

export interface BreakRule {
  min_work_minutes: number;
  required_break_minutes: number;
}

export interface EntryCalc {
  span_minutes: number;
  break_minutes: number;
  worked_minutes: number;
  required_break_minutes: number;
  break_shortfall_minutes: number;
  overtime_minutes: number;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const toMinutes = (ms: number) => Math.floor(ms / MINUTE_MS);

/** Clock-in may match a shift that starts up to this many hours later. */
export const SHIFT_EARLY_CLOCK_IN_HOURS = 3;
export const MAX_SHIFT_HOURS = 16;

export function calcEntry(
  entry: { clock_in: string; clock_out: string | null },
  breaks: BreakLike[],
  rules: BreakRule[],
  weeklyTargetHours: number,
  now: Date,
): EntryCalc {
  const start = Date.parse(entry.clock_in);
  const end = entry.clock_out ? Date.parse(entry.clock_out) : now.getTime();
  const spanMs = Math.max(0, end - start);

  let breakMs = 0;
  for (const b of breaks) {
    const bStart = Math.max(Date.parse(b.start_at), start);
    const bEnd = Math.min(b.end_at ? Date.parse(b.end_at) : end, end);
    if (bEnd > bStart) breakMs += bEnd - bStart;
  }
  breakMs = Math.min(breakMs, spanMs);

  const span_minutes = toMinutes(spanMs);
  const break_minutes = toMinutes(breakMs);
  const workedMs = spanMs - breakMs;
  const worked_minutes = toMinutes(workedMs);

  const required_break_minutes = rules
    .filter((r) => r.min_work_minutes <= span_minutes)
    .reduce((max, r) => Math.max(max, r.required_break_minutes), 0);

  const dailyTargetMs = ((weeklyTargetHours * 60) / 5) * MINUTE_MS;

  return {
    span_minutes,
    break_minutes,
    worked_minutes,
    required_break_minutes,
    break_shortfall_minutes: Math.max(0, required_break_minutes - break_minutes),
    overtime_minutes: toMinutes(Math.max(0, workedMs - dailyTargetMs)),
  };
}

export function isLate(
  clockIn: string,
  plannedStart: string | null,
  graceMinutes = 5,
): boolean {
  if (!plannedStart) return false;
  return Date.parse(clockIn) - Date.parse(plannedStart) > graceMinutes * MINUTE_MS;
}

const cairo = (date: Date) => DateTime.fromJSDate(date, { zone: TZ });

export function startOfWeekCairo(date: Date): Date {
  return cairo(date).startOf('week').toJSDate();
}

export function endOfWeekCairo(date: Date): Date {
  return cairo(date).startOf('week').plus({ weeks: 1 }).toJSDate();
}

export function dayKeyCairo(date: Date): string {
  return cairo(date).toFormat('yyyy-MM-dd');
}

/** Cairo local time as 'YYYY-MM-DD HH:mm'. */
export function localTimeCairo(date: Date): string {
  return cairo(date).toFormat('yyyy-MM-dd HH:mm');
}

/** Start (00:00 Cairo) of a 'YYYY-MM-DD' day, as a UTC Date. */
export function dayStartCairo(dayKey: string): Date {
  return DateTime.fromISO(dayKey, { zone: TZ }).startOf('day').toJSDate();
}

/** Adds whole calendar days to a 'YYYY-MM-DD' key. */
export function addDaysToKey(dayKey: string, days: number): string {
  return DateTime.fromISO(dayKey, { zone: TZ }).plus({ days }).toFormat('yyyy-MM-dd');
}

/** from = start of the from day in Cairo, to = start of the day after the to day. */
export function dayRangeCairo(from: string, to: string): { start: Date; end: Date };
export function dayRangeCairo(from?: string, to?: string): { start?: Date; end?: Date };
export function dayRangeCairo(
  from?: string,
  to?: string,
): { start?: Date; end?: Date } {
  return {
    start: from ? dayStartCairo(from) : undefined,
    end: to ? dayStartCairo(addDaysToKey(to, 1)) : undefined,
  };
}

/** Today's Cairo day as [start, end). */
export function todayRangeCairo(now: Date): { start: Date; end: Date } {
  const start = cairo(now).startOf('day');
  return { start: start.toJSDate(), end: start.plus({ days: 1 }).toJSDate() };
}

/** A shift matches clock-in when planned_start <= latestStart and planned_end >= earliestEnd. */
export function shiftMatchWindow(now: Date): { latestStart: Date; earliestEnd: Date } {
  return {
    latestStart: new Date(now.getTime() + SHIFT_EARLY_CLOCK_IN_HOURS * HOUR_MS),
    earliestEnd: now,
  };
}

export function shiftTimesError(start: Date, end: Date): string | null {
  if (end.getTime() <= start.getTime()) return 'planned_end must be after planned_start';
  if (end.getTime() - start.getTime() > MAX_SHIFT_HOURS * HOUR_MS) {
    return `A shift cannot be longer than ${MAX_SHIFT_HOURS} hours`;
  }
  return null;
}

/** Validates corrected entry times. An open entry (no clock_out) is measured up to now. */
export function correctionTimesError(
  clockIn: Date,
  clockOut: Date | null,
  now: Date,
): string | null {
  const end = clockOut ?? now;
  if (end.getTime() <= clockIn.getTime()) return 'clock_out must be after clock_in';
  if (clockOut && clockOut.getTime() > now.getTime()) {
    return 'clock_out cannot be in the future';
  }
  return null;
}
