import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { CurrentResponse } from '@/types/api';

export const currentEntryKey = ['time-entries', 'current'] as const;

export interface CurrentEntryData extends CurrentResponse {
  /** server clock minus device clock, in ms. Add it to Date.now() to get server time. */
  clockOffsetMs: number;
}

async function fetchCurrent(): Promise<CurrentEntryData> {
  const sentAt = Date.now();
  const data = await api<CurrentResponse>('GET', '/time-entries/current');
  const receivedAt = Date.now();
  // Assume the server stamped the time halfway through the round trip.
  const offset = Date.parse(data.server_time) - (sentAt + receivedAt) / 2;
  return { ...data, clockOffsetMs: Number.isFinite(offset) ? Math.round(offset) : 0 };
}

export function useCurrentEntry() {
  return useQuery({ queryKey: currentEntryKey, queryFn: fetchCurrent });
}
