import { describe, expect, it } from 'vitest';
import { aggregate, type ReportRow } from './reports.js';

const rules = [
  { min_work_minutes: 360, required_break_minutes: 30 },
  { min_work_minutes: 540, required_break_minutes: 45 },
];
const now = new Date('2026-12-20T20:00:00Z');

const row = (over: Partial<ReportRow>): ReportRow => ({
  user_id: 'u1',
  name: 'Sara',
  weekly_target_hours: 40,
  clock_in: '2026-12-14T07:00:00Z',
  clock_out: '2026-12-14T15:00:00Z',
  shift_planned_start: null,
  breaks: [{ start_at: '2026-12-14T11:00:00Z', end_at: '2026-12-14T11:30:00Z' }],
  ...over,
});

describe('aggregate', () => {
  it('returns zero totals for an empty input', () => {
    expect(aggregate([], rules, now)).toEqual({
      totals: {
        entries_count: 0,
        worked_minutes: 0,
        break_minutes: 0,
        overtime_minutes: 0,
        late_count: 0,
        missed_break_count: 0,
      },
      per_employee: [],
    });
  });

  it('computes daily overtime over two entries on the same Cairo day', () => {
    // 07:00-12:00 (300 min) and 13:00-17:00 (240 min), no breaks: 540 worked, 480 target.
    const r = aggregate(
      [
        row({ clock_in: '2026-12-14T11:00:00Z', clock_out: '2026-12-14T15:00:00Z', breaks: [] }),
        row({ clock_in: '2026-12-14T05:00:00Z', clock_out: '2026-12-14T10:00:00Z', breaks: [] }),
      ],
      rules,
      now,
    );
    expect(r.per_employee).toHaveLength(1);
    expect(r.per_employee[0]).toMatchObject({
      entries_count: 2,
      worked_minutes: 540,
      overtime_minutes: 60,
      missed_break_count: 0,
    });
  });

  it('does not add overtime across different days', () => {
    const r = aggregate(
      [
        row({ clock_in: '2026-12-14T05:00:00Z', clock_out: '2026-12-14T10:00:00Z', breaks: [] }),
        row({ clock_in: '2026-12-15T05:00:00Z', clock_out: '2026-12-15T10:00:00Z', breaks: [] }),
      ],
      rules,
      now,
    );
    expect(r.totals.overtime_minutes).toBe(0);
  });

  it('counts late and missed break entries per employee and in totals, sorted by name', () => {
    const r = aggregate(
      [
        row({ user_id: 'u1', name: 'Sara' }),
        row({
          user_id: 'u2',
          name: 'Ahmed',
          clock_in: '2026-12-14T07:20:00Z',
          shift_planned_start: '2026-12-14T07:00:00Z',
        }),
        row({ user_id: 'u3', name: 'Omar', breaks: [] }),
      ],
      rules,
      now,
    );
    expect(r.per_employee.map((e) => e.name)).toEqual(['Ahmed', 'Omar', 'Sara']);
    expect(r.per_employee[0]).toMatchObject({ late_count: 1, missed_break_count: 0 });
    expect(r.per_employee[1]).toMatchObject({
      late_count: 0,
      missed_break_count: 1,
      worked_minutes: 480,
      break_minutes: 0,
    });
    expect(r.totals).toEqual({
      entries_count: 3,
      worked_minutes: 450 + 430 + 480,
      break_minutes: 60,
      overtime_minutes: 0,
      late_count: 1,
      missed_break_count: 1,
    });
  });
});
