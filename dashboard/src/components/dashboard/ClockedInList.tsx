import { useNow } from '../../hooks/useNow';
import { errorMessage } from '../../lib/api';
import { formatElapsed, formatShortDate, formatTime, isTodayCairo } from '../../lib/time';
import type { TimeEntry } from '../../lib/types';
import { UsersIcon } from '../icons';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

interface ClockedInListProps {
  entries: TimeEntry[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}

function ElapsedTime({ since }: { since: string }) {
  const now = useNow(1000);
  return (
    <span className="font-mono text-sm font-medium text-emerald-700 tabular-nums">
      {formatElapsed(now - Date.parse(since))}
    </span>
  );
}

export function ClockedInList({ entries, loading, error, onRetry, retrying }: ClockedInListProps) {
  let content;
  if (loading) {
    content = (
      <ul className="divide-y divide-slate-100">
        {Array.from({ length: 3 }, (_, i) => (
          <li key={i} className="flex items-center gap-3 px-5 py-3">
            <Skeleton className="size-8 rounded-full" />
            <div className="flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-32" />
              <Skeleton className="h-3 w-20" />
            </div>
            <Skeleton className="h-4 w-16" />
          </li>
        ))}
      </ul>
    );
  } else if (error) {
    content = (
      <ErrorState message={errorMessage(error)} onRetry={onRetry} retrying={retrying} className="py-8" />
    );
  } else if (!entries || entries.length === 0) {
    content = (
      <EmptyState
        icon={<UsersIcon />}
        title="Nobody is clocked in"
        description="Open time entries will appear here."
        className="py-8"
      />
    );
  } else {
    content = (
      <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto">
        {entries.map((entry) => {
          const name = entry.profile?.name ?? 'Unknown employee';
          return (
            <li key={entry.id} className="flex items-center gap-3 px-5 py-3">
              <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-emerald-50 text-xs font-semibold text-emerald-700">
                {name.charAt(0).toUpperCase()}
                <span className="absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full bg-emerald-500 ring-2 ring-white" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{name}</p>
                <p className="text-xs text-slate-500">
                  Since {formatTime(entry.clock_in)}
                  {!isTodayCairo(entry.clock_in) && ` (${formatShortDate(entry.clock_in)})`}
                </p>
              </div>
              <ElapsedTime since={entry.clock_in} />
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Card className="flex flex-col">
      <CardHeader
        title="Who is clocked in"
        description={entries && !loading && !error ? `${entries.length} currently working` : undefined}
      />
      {content}
    </Card>
  );
}
