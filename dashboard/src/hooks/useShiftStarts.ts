import { useQueries } from '@tanstack/react-query';
import { api } from '../lib/api';
import { addHoursToIso, weekStartKeyOf } from '../lib/time';
import type { Shift, TimeEntry } from '../lib/types';

/** A clock-in can attach to a shift that starts up to 3 hours later (backend rule). */
const EARLY_CLOCK_IN_HOURS = 3;

/**
 * The admin entries list has no shift data, so the shifts of the weeks shown are
 * loaded to know each linked shift's planned start (used for the Late badge).
 */
export function useShiftStarts(entries: TimeEntry[] | undefined) {
  const weeks = new Set<string>();
  for (const entry of entries ?? []) {
    if (!entry.shift_id) continue;
    weeks.add(weekStartKeyOf(entry.clock_in));
    weeks.add(weekStartKeyOf(addHoursToIso(entry.clock_in, EARLY_CLOCK_IN_HOURS)));
  }

  const results = useQueries({
    queries: [...weeks].sort().map((week) => ({
      queryKey: ['shifts', 'week', week],
      queryFn: ({ signal }: { signal: AbortSignal }) =>
        api<Shift[]>('/shifts', { signal, query: { week_start: week } }),
      staleTime: 60_000,
    })),
  });

  const starts = new Map<string, string>();
  for (const result of results) {
    for (const shift of result.data ?? []) starts.set(shift.id, shift.planned_start);
  }
  return { starts, loading: results.some((r) => r.isPending) };
}
