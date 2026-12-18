import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ApiError } from '../lib/api';
import type { CorrectionBody, EntryStatus, Paginated, TimeEntry, TimeEntryRow } from '../lib/types';

export const TIME_ENTRIES_PAGE_SIZE = 20;

export interface TimeEntryFilters {
  from: string;
  to: string;
  userId: string;
  status: EntryStatus | '';
  page: number;
}

export function useTimeEntries(filters: TimeEntryFilters, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ['time-entries', 'list', filters],
    queryFn: ({ signal }) =>
      api<Paginated<TimeEntry>>('/time-entries', {
        signal,
        query: {
          from: filters.from,
          to: filters.to,
          user_id: filters.userId,
          status: filters.status,
          page: filters.page,
          page_size: TIME_ENTRIES_PAGE_SIZE,
        },
      }),
    placeholderData: keepPreviousData,
  });
}

/** Refreshes every view that shows time entries. */
function useInvalidateEntries() {
  const queryClient = useQueryClient();
  return () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: ['time-entries'] }),
      queryClient.invalidateQueries({ queryKey: ['dashboard'] }),
    ]);
}

export function useApproveEntry() {
  const invalidate = useInvalidateEntries();
  return useMutation<TimeEntryRow, ApiError, string>({
    mutationFn: (id) => api<TimeEntryRow>(`/time-entries/${id}/approve`, { method: 'PATCH', body: {} }),
    onSuccess: () => invalidate(),
  });
}

export interface CorrectEntryInput {
  id: string;
  body: CorrectionBody;
}

export function useCorrectEntry() {
  const invalidate = useInvalidateEntries();
  return useMutation<TimeEntryRow, ApiError, CorrectEntryInput>({
    mutationFn: ({ id, body }) => api<TimeEntryRow>(`/time-entries/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidate(),
  });
}
