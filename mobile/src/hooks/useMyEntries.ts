import { useInfiniteQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { HistoryEntry, Paginated } from '@/types/api';

export const myEntriesKey = ['time-entries', 'my'] as const;
export const HISTORY_PAGE_SIZE = 20;

/** GET /time-entries/my, newest first, loaded page by page. */
export function useMyEntries() {
  return useInfiniteQuery({
    queryKey: myEntriesKey,
    queryFn: ({ pageParam }) =>
      api<Paginated<HistoryEntry>>(
        'GET',
        `/time-entries/my?page=${pageParam}&page_size=${HISTORY_PAGE_SIZE}`,
      ),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.items.length > 0 && last.page * last.page_size < last.total ? last.page + 1 : undefined,
  });
}
