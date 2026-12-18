import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query';
import { api, type ApiError } from '../lib/api';
import type { ReportExport, ReportSummary } from '../lib/types';

export interface ReportFilters {
  from: string;
  to: string;
  userId: string;
}

const toQuery = (filters: ReportFilters) => ({
  from: filters.from,
  to: filters.to,
  user_id: filters.userId,
});

export function useReportSummary(filters: ReportFilters, enabled: boolean) {
  return useQuery({
    enabled,
    queryKey: ['reports', 'summary', filters],
    queryFn: ({ signal }) =>
      api<ReportSummary>('/reports/summary', { signal, query: toQuery(filters) }),
    placeholderData: keepPreviousData,
  });
}

export function useExportReport() {
  return useMutation<ReportExport, ApiError, ReportFilters>({
    mutationFn: (filters) => api<ReportExport>('/reports/export', { query: toQuery(filters) }),
  });
}
