import { calcEntry, dayKeyCairo, isLate, type BreakLike, type BreakRule } from './time.js';

/** A closed time entry with what the reports need. */
export interface ReportRow {
  user_id: string;
  name: string;
  weekly_target_hours: number;
  clock_in: string;
  clock_out: string;
  shift_planned_start: string | null;
  breaks: BreakLike[];
}

export interface ReportTotals {
  entries_count: number;
  worked_minutes: number;
  break_minutes: number;
  overtime_minutes: number;
  late_count: number;
  missed_break_count: number;
}

export interface EmployeeSummary extends ReportTotals {
  user_id: string;
  name: string;
}

export type ComputedRow<T extends ReportRow> = T & {
  day: string;
  break_minutes: number;
  worked_minutes: number;
  break_shortfall_minutes: number;
  late: boolean;
  /** Daily overtime, attributed to the first entry of the user and day, 0 on the others. */
  overtime_minutes: number;
};

const emptyTotals = (): ReportTotals => ({
  entries_count: 0,
  worked_minutes: 0,
  break_minutes: 0,
  overtime_minutes: 0,
  late_count: 0,
  missed_break_count: 0,
});

const byNameThenClockIn = (a: ReportRow, b: ReportRow) =>
  a.name.localeCompare(b.name) ||
  a.user_id.localeCompare(b.user_id) ||
  Date.parse(a.clock_in) - Date.parse(b.clock_in);

/** Computes every row and sorts them by employee name, then clock_in. */
export function computeRows<T extends ReportRow>(
  rows: T[],
  rules: BreakRule[],
  now: Date,
): ComputedRow<T>[] {
  const computed = [...rows].sort(byNameThenClockIn).map((row) => {
    const calc = calcEntry(row, row.breaks, rules, row.weekly_target_hours, now);
    return {
      ...row,
      day: dayKeyCairo(new Date(row.clock_in)),
      break_minutes: calc.break_minutes,
      worked_minutes: calc.worked_minutes,
      break_shortfall_minutes: calc.break_shortfall_minutes,
      late: isLate(row.clock_in, row.shift_planned_start),
      overtime_minutes: 0,
    };
  });

  const days = new Map<string, ComputedRow<T>[]>();
  for (const row of computed) {
    const key = `${row.user_id}|${row.day}`;
    const group = days.get(key);
    if (group) group.push(row);
    else days.set(key, [row]);
  }
  for (const group of days.values()) {
    const first = group[0]!;
    const dailyTarget = (first.weekly_target_hours * 60) / 5;
    const worked = group.reduce((sum, r) => sum + r.worked_minutes, 0);
    first.overtime_minutes = Math.floor(Math.max(0, worked - dailyTarget));
  }
  return computed;
}

export function aggregate(
  rows: ReportRow[],
  rules: BreakRule[],
  now: Date,
): { totals: ReportTotals; per_employee: EmployeeSummary[] } {
  const totals = emptyTotals();
  const employees = new Map<string, EmployeeSummary>();

  for (const row of computeRows(rows, rules, now)) {
    let emp = employees.get(row.user_id);
    if (!emp) {
      emp = { user_id: row.user_id, name: row.name, ...emptyTotals() };
      employees.set(row.user_id, emp);
    }
    for (const target of [emp, totals]) {
      target.entries_count += 1;
      target.worked_minutes += row.worked_minutes;
      target.break_minutes += row.break_minutes;
      target.overtime_minutes += row.overtime_minutes;
      if (row.late) target.late_count += 1;
      if (row.break_shortfall_minutes > 0) target.missed_break_count += 1;
    }
  }

  // computeRows already sorted by name, and Map keeps insertion order.
  return { totals, per_employee: [...employees.values()] };
}
