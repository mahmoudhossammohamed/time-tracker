import { useIsFetching, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { addDaysToKey, todayKey, weekStartKey } from '../lib/time';
import type { Paginated, ReportSummary, TimeEntry } from '../lib/types';

const REFRESH_MS = 30_000;

/** Open entries that started yesterday or today (Cairo). */
export function useOpenEntries() {
  const to = todayKey();
  const from = addDaysToKey(to, -1);
  return useQuery({
    queryKey: ['dashboard', 'open-entries', from, to],
    queryFn: ({ signal }) =>
      api<Paginated<TimeEntry>>('/time-entries', { signal, query: { from, to, page_size: 50 } }),
    select: (data) =>
      data.items
        .filter((e) => e.clock_out === null)
        .sort((a, b) => Date.parse(a.clock_in) - Date.parse(b.clock_in)),
    refetchInterval: REFRESH_MS,
  });
}

/** Report summary from Monday of this week through today (Cairo). */
export function useWeekSummary() {
  const from = weekStartKey();
  const to = todayKey();
  const query = useQuery({
    queryKey: ['dashboard', 'week-summary', from, to],
    queryFn: ({ signal }) => api<ReportSummary>('/reports/summary', { signal, query: { from, to } }),
    refetchInterval: REFRESH_MS,
  });
  return { ...query, from, to };
}

export function usePendingCount() {
  return useQuery({
    queryKey: ['dashboard', 'pending-count'],
    queryFn: ({ signal }) =>
      api<Paginated<TimeEntry>>('/time-entries', { signal, query: { status: 'pending', page_size: 1 } }),
    select: (data) => data.total,
    refetchInterval: REFRESH_MS,
  });
}

export function useRefreshDashboard() {
  const queryClient = useQueryClient();
  const fetching = useIsFetching({ queryKey: ['dashboard'] }) > 0;
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['dashboard'] });
  return { refresh, fetching };
}
