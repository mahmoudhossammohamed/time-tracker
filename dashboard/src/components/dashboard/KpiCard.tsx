import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { Card } from '../ui/Card';
import { Skeleton } from '../ui/Skeleton';

type Accent = 'indigo' | 'emerald' | 'violet' | 'amber' | 'sky';

const accents: Record<Accent, string> = {
  indigo: 'bg-indigo-50 text-indigo-600',
  emerald: 'bg-emerald-50 text-emerald-600',
  violet: 'bg-violet-50 text-violet-600',
  amber: 'bg-amber-50 text-amber-600',
  sky: 'bg-sky-50 text-sky-600',
};

interface KpiCardProps {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon: ReactNode;
  accent?: Accent;
  loading?: boolean;
  error?: boolean;
}

export function KpiCard({ label, value, hint, icon, accent = 'indigo', loading, error }: KpiCardProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-slate-500">{label}</p>
        <span className={cn('grid size-9 shrink-0 place-items-center rounded-lg', accents[accent])}>
          {icon}
        </span>
      </div>
      <div className="mt-2">
        {loading ? (
          <>
            <Skeleton className="h-8 w-24" />
            <Skeleton className="mt-2 h-3 w-32" />
          </>
        ) : error ? (
          <>
            <p className="text-2xl font-semibold text-slate-300">—</p>
            <p className="mt-1 text-xs text-red-600">Could not load</p>
          </>
        ) : (
          <>
            <p className="text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">{value}</p>
            {hint && <p className="mt-1 text-xs text-slate-500">{hint}</p>}
          </>
        )}
      </div>
    </Card>
  );
}
