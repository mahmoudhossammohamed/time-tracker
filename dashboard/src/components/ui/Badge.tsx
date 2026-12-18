import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { formatMinutes } from '../../lib/time';
import type { EntryStatus } from '../../lib/types';
import { TrendingUpIcon, WarningIcon } from '../icons';

type Tone = 'slate' | 'amber' | 'green' | 'blue' | 'red' | 'indigo' | 'purple';

const tones: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-500/20',
  amber: 'bg-amber-50 text-amber-800 ring-amber-600/25',
  green: 'bg-emerald-50 text-emerald-700 ring-emerald-600/25',
  blue: 'bg-sky-50 text-sky-700 ring-sky-600/25',
  red: 'bg-red-50 text-red-700 ring-red-600/20',
  indigo: 'bg-indigo-50 text-indigo-700 ring-indigo-600/20',
  purple: 'bg-violet-50 text-violet-700 ring-violet-600/20',
};

interface BadgeProps {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  title?: string;
}

export function Badge({ tone = 'slate', children, className, title }: BadgeProps) {
  return (
    <span
      title={title}
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

const statusTone: Record<EntryStatus, Tone> = {
  pending: 'amber',
  approved: 'green',
  corrected: 'blue',
};

const statusLabel: Record<EntryStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  corrected: 'Corrected',
};

export function StatusBadge({ status }: { status: EntryStatus }) {
  return (
    <Badge tone={statusTone[status]}>
      <span className="size-1.5 rounded-full bg-current" aria-hidden="true" />
      {statusLabel[status]}
    </Badge>
  );
}

export function LateBadge() {
  return (
    <Badge tone="red" title="Clocked in more than 5 minutes after the shift start">
      <WarningIcon className="size-3" />
      Late
    </Badge>
  );
}

export function OvertimeBadge({ minutes }: { minutes: number }) {
  return (
    <Badge tone="purple" title="Worked beyond the daily target">
      <TrendingUpIcon className="size-3" />
      {formatMinutes(minutes)}
    </Badge>
  );
}

export function InProgressBadge() {
  return (
    <Badge tone="indigo">
      <span className="relative flex size-1.5" aria-hidden="true">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-indigo-400 opacity-75" />
        <span className="relative inline-flex size-1.5 rounded-full bg-indigo-500" />
      </span>
      In progress
    </Badge>
  );
}
