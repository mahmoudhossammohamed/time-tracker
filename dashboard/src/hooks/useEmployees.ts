import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import type { Employee } from '../lib/types';

export function useEmployees() {
  return useQuery({
    queryKey: ['employees'],
    queryFn: ({ signal }) => api<Employee[]>('/employees', { signal }),
    staleTime: 5 * 60_000,
  });
}
