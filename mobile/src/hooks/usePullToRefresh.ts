import { useCallback, useState } from 'react';

/**
 * Spinner state for a RefreshControl. Only a user pull shows the spinner, so background
 * refetches do not make the list jump.
 */
export function usePullToRefresh(refetch: () => Promise<unknown>) {
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await refetch();
    } finally {
      setRefreshing(false);
    }
  }, [refetch]);
  return { refreshing, onRefresh };
}
