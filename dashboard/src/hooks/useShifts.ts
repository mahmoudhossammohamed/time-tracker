import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api, type ApiError } from '../lib/api';
import type { CreateShiftBody, Shift, ShiftRow, UpdateShiftBody } from '../lib/types';

/** Shifts starting in the Cairo week that begins on `weekStart` (a Monday). */
export function useWeekShifts(weekStart: string) {
  return useQuery({
    // Same key as useShiftStarts so both views share the cache.
    queryKey: ['shifts', 'week', weekStart],
    queryFn: ({ signal }) => api<Shift[]>('/shifts', { signal, query: { week_start: weekStart } }),
  });
}

function useInvalidateShifts() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: ['shifts'] });
}

export function useCreateShift() {
  const invalidate = useInvalidateShifts();
  return useMutation<ShiftRow, ApiError, CreateShiftBody>({
    mutationFn: (body) => api<ShiftRow>('/shifts', { method: 'POST', body }),
    onSuccess: () => invalidate(),
  });
}

export interface UpdateShiftInput {
  id: string;
  body: UpdateShiftBody;
}

export function useUpdateShift() {
  const invalidate = useInvalidateShifts();
  return useMutation<ShiftRow, ApiError, UpdateShiftInput>({
    mutationFn: ({ id, body }) => api<ShiftRow>(`/shifts/${id}`, { method: 'PATCH', body }),
    onSuccess: () => invalidate(),
  });
}
