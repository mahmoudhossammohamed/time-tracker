import type { ReactNode } from 'react';
import { labelBase } from './styles';

interface FieldProps {
  id: string;
  label?: string;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
}

/** Label, control and an error or hint line wired with ids. */
export function Field({ id, label, error, hint, children }: FieldProps) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={id} className={labelBase}>
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p id={`${id}-msg`} className="text-xs font-medium text-red-600">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-msg`} className="text-xs text-slate-500">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
