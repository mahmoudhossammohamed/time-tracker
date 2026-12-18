import { errorMessage } from '../../lib/api';
import { formatMinutes } from '../../lib/time';
import type { EmployeeSummary } from '../../lib/types';
import { ChartIcon } from '../icons';
import { Card, CardHeader } from '../ui/Card';
import { EmptyState } from '../ui/EmptyState';
import { ErrorState } from '../ui/ErrorState';
import { Skeleton } from '../ui/Skeleton';

interface HoursByEmployeeProps {
  employees: EmployeeSummary[] | undefined;
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}

export function HoursByEmployee({ employees, loading, error, onRetry, retrying }: HoursByEmployeeProps) {
  const rows = [...(employees ?? [])].sort((a, b) => b.worked_minutes - a.worked_minutes);
  const max = Math.max(1, ...rows.map((r) => r.worked_minutes));

  let content;
  if (loading) {
    content = (
      <div className="space-y-4 px-5 py-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="space-y-1.5">
            <Skeleton className="h-3.5 w-40" />
            <Skeleton className="h-2.5 w-full" />
          </div>
        ))}
      </div>
    );
  } else if (error) {
    content = (
      <ErrorState message={errorMessage(error)} onRetry={onRetry} retrying={retrying} className="py-8" />
    );
  } else if (rows.length === 0) {
    content = (
      <EmptyState
        icon={<ChartIcon />}
        title="No hours yet this week"
        description="Completed entries will appear here."
        className="py-8"
      />
    );
  } else {
    content = (
      <ul className="max-h-96 space-y-4 overflow-y-auto px-5 py-4">
        {rows.map((row) => {
          const percent = (row.worked_minutes / max) * 100;
          return (
            <li key={row.user_id}>
              <div className="mb-1.5 flex items-baseline justify-between gap-3 text-sm">
                <span className="truncate font-medium text-slate-700">{row.name}</span>
                <span className="shrink-0 text-slate-500 tabular-nums">
                  {formatMinutes(row.worked_minutes)}
                  {row.overtime_minutes > 0 && (
                    <span className="ml-1.5 text-xs text-violet-600">
                      +{formatMinutes(row.overtime_minutes)} OT
                    </span>
                  )}
                </span>
              </div>
              <div
                className="h-2.5 overflow-hidden rounded-full bg-slate-100"
                role="meter"
                aria-label={`${row.name} worked ${formatMinutes(row.worked_minutes)}`}
                aria-valuemin={0}
                aria-valuemax={max}
                aria-valuenow={row.worked_minutes}
              >
                <div
                  className="h-full rounded-full bg-indigo-500 transition-[width] duration-500"
                  style={{ width: `${percent}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <Card className="flex flex-col">
      <CardHeader title="Hours by employee (this week)" description="Worked time from completed entries" />
      {content}
    </Card>
  );
}
