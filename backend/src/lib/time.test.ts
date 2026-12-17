import { describe, expect, it } from 'vitest';
import { calcEntry, isLate, startOfWeekCairo } from './time.js';

const rules = [
  { min_work_minutes: 360, required_break_minutes: 30 },
  { min_work_minutes: 540, required_break_minutes: 45 },
];
const now = new Date('2026-12-14T20:00:00Z');

describe('calcEntry', () => {
  it('handles an 8 hour entry with a 30 minute break', () => {
    const r = calcEntry(
      { clock_in: '2026-12-14T06:00:00Z', clock_out: '2026-12-14T14:00:00Z' },
      [{ start_at: '2026-12-14T10:00:00Z', end_at: '2026-12-14T10:30:00Z' }],
      rules,
      40,
      now,
    );
    expect(r).toEqual({
      span_minutes: 480,
      break_minutes: 30,
      worked_minutes: 450,
      required_break_minutes: 30,
      break_shortfall_minutes: 0,
      overtime_minutes: 0,
    });
  });

  it('counts a running break until now for an open entry', () => {
    const r = calcEntry(
      { clock_in: '2026-12-14T18:00:00Z', clock_out: null },
      [{ start_at: '2026-12-14T19:45:00Z', end_at: null }],
      rules,
      40,
      now,
    );
    expect(r.span_minutes).toBe(120);
    expect(r.break_minutes).toBe(15);
    expect(r.worked_minutes).toBe(105);
  });

  it('clamps a break that lies partly outside the entry', () => {
    const r = calcEntry(
      { clock_in: '2026-12-14T08:00:00Z', clock_out: '2026-12-14T10:00:00Z' },
      [
        { start_at: '2026-12-14T07:30:00Z', end_at: '2026-12-14T08:10:00Z' },
        { start_at: '2026-12-14T09:50:00Z', end_at: '2026-12-14T11:00:00Z' },
        { start_at: '2026-12-14T12:00:00Z', end_at: '2026-12-14T12:30:00Z' },
      ],
      rules,
      40,
      now,
    );
    expect(r.break_minutes).toBe(20);
    expect(r.worked_minutes).toBe(100);
  });

  it('requires a break only from 360 minutes of span', () => {
    const at = (minutes: number) =>
      calcEntry(
        {
          clock_in: '2026-12-14T06:00:00Z',
          clock_out: new Date(Date.parse('2026-12-14T06:00:00Z') + minutes * 60_000).toISOString(),
        },
        [],
        rules,
        40,
        now,
      );
    expect(at(359).required_break_minutes).toBe(0);
    expect(at(359).break_shortfall_minutes).toBe(0);
    expect(at(360).required_break_minutes).toBe(30);
    expect(at(360).break_shortfall_minutes).toBe(30);
  });

  it('computes daily overtime against a 40 hour week (480 minute day)', () => {
    const r = calcEntry(
      { clock_in: '2026-12-14T06:00:00Z', clock_out: '2026-12-14T15:45:00Z' },
      [{ start_at: '2026-12-14T10:00:00Z', end_at: '2026-12-14T10:45:00Z' }],
      rules,
      40,
      now,
    );
    expect(r.worked_minutes).toBe(540);
    expect(r.overtime_minutes).toBe(60);
  });
});

describe('isLate', () => {
  const planned = '2026-12-14T08:00:00Z';
  it('is false at exactly the grace period', () => {
    expect(isLate('2026-12-14T08:05:00Z', planned)).toBe(false);
  });
  it('is true after the grace period', () => {
    expect(isLate('2026-12-14T08:06:00Z', planned)).toBe(true);
  });
  it('is false without a planned start', () => {
    expect(isLate('2026-12-14T08:06:00Z', null)).toBe(false);
  });
});

describe('startOfWeekCairo', () => {
  it('returns Monday 00:00 Cairo as UTC', () => {
    expect(startOfWeekCairo(new Date('2026-12-13T22:30:00Z')).toISOString()).toBe(
      '2026-12-13T22:00:00.000Z',
    );
  });
});
