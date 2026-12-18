import { cn } from '../../lib/cn';
import { AlertIcon, RefreshIcon } from '../icons';
import { Button } from './Button';

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  retrying?: boolean;
  /** Inline banner instead of a centered block. */
  compact?: boolean;
  className?: string;
}

export function ErrorState({
  title = 'Something went wrong',
  message,
  onRetry,
  retrying = false,
  compact = false,
  className,
}: ErrorStateProps) {
  const retry = onRetry && (
    <Button
      variant="secondary"
      size="sm"
      onClick={onRetry}
      loading={retrying}
      icon={<RefreshIcon className="size-3.5" />}
    >
      Retry
    </Button>
  );

  if (compact) {
    return (
      <div
        role="alert"
        className={cn(
          'flex flex-wrap items-center gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3',
          className,
        )}
      >
        <AlertIcon className="size-5 shrink-0 text-red-500" />
        <div className="min-w-0 flex-1 text-sm">
          <p className="font-medium text-red-800">{title}</p>
          <p className="text-red-700">{message}</p>
        </div>
        {retry}
      </div>
    );
  }

  return (
    <div
      role="alert"
      className={cn('flex flex-col items-center justify-center px-6 py-12 text-center', className)}
    >
      <div className="mb-3 grid size-11 place-items-center rounded-full bg-red-50 text-red-500">
        <AlertIcon />
      </div>
      <p className="text-sm font-semibold text-slate-900">{title}</p>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>
      {retry && <div className="mt-4">{retry}</div>}
    </div>
  );
}
