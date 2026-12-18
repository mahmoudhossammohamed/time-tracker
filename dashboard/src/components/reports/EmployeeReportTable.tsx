import { useState } from 'react';
import { cn } from '../../lib/cn';
import { formatMinutes } from '../../lib/time';
import type { EmployeeSummary } from '../../lib/types';
import { ChevronDownIcon, ChevronUpDownIcon, ChevronUpIcon } from '../icons';
import { Table, TableSkeletonRows, TBody, TD, THead, TR } from '../ui/Table';

type SortKey =
  | 'name'
  | 'entries_count'
  | 'worked_minutes'
  | 'break_minutes'
  | 'overtime_minutes'
  | 'late_count'
  | 'missed_break_count';

interface Column {
  key: SortKey;
  label: string;
  minutes?: boolean;
}

const COLUMNS: Column[] = [
  { key: 'name', label: 'Employee' },
  { key: 'entries_count', label: 'Entries' },
  { key: 'worked_minutes', label: 'Worked', minutes: true },
  { key: 'break_minutes', label: 'Break', minutes: true },
  { key: 'overtime_minutes', label: 'Overtime', minutes: true },
  { key: 'late_count', label: 'Late' },
  { key: 'missed_break_count', label: 'Missed breaks' },
];

interface Sort {
  key: SortKey;
  dir: 'asc' | 'desc';
}

function compare(a: EmployeeSummary, b: EmployeeSummary, sort: Sort): number {
  const result =
    sort.key === 'name' ? a.name.localeCompare(b.name) : a[sort.key] - b[sort.key];
  const directed = sort.dir === 'asc' ? result : -result;
  return directed || a.name.localeCompare(b.name);
}

interface EmployeeReportTableProps {
  rows: EmployeeSummary[];
  loading: boolean;
}

/** Per-employee totals, sortable by clicking a column header. */
export function EmployeeReportTable({ rows, loading }: EmployeeReportTableProps) {
  const [sort, setSort] = useState<Sort>({ key: 'name', dir: 'asc' });
  const sorted = [...rows].sort((a, b) => compare(a, b, sort));

  const toggle = (key: SortKey) =>
    setSort((current) =>
      current.key === key
        ? { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' ? 'asc' : 'desc' },
    );

  return (
    <Table>
      <THead>
        <tr>
          {COLUMNS.map((column) => {
            const active = sort.key === column.key;
            const Icon = !active ? ChevronUpDownIcon : sort.dir === 'asc' ? ChevronUpIcon : ChevronDownIcon;
            return (
              <th
                key={column.key}
                scope="col"
                aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                className={cn(
                  'p-0 text-xs whitespace-nowrap text-slate-500',
                  column.key === 'name' ? 'text-left' : 'text-right',
                )}
              >
                <button
                  type="button"
                  onClick={() => toggle(column.key)}
                  className={cn(
                    'inline-flex w-full items-center gap-1 px-4 py-3 font-semibold tracking-wide uppercase transition-colors hover:text-slate-800',
                    'focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-600',
                    column.key !== 'name' && 'justify-end',
                    active && 'text-slate-800',
                  )}
                >
                  {column.label}
                  <Icon className={cn('size-3.5', active ? 'text-indigo-600' : 'text-slate-400')} />
                </button>
              </th>
            );
          })}
        </tr>
      </THead>
      <TBody>
        {loading ? (
          <TableSkeletonRows rows={5} columns={COLUMNS.length} />
        ) : (
          sorted.map((row) => (
            <TR key={row.user_id}>
              <TD className="font-medium text-slate-900">{row.name || 'Unknown employee'}</TD>
              <TD className="text-right tabular-nums">{row.entries_count}</TD>
              <TD className="text-right tabular-nums">{formatMinutes(row.worked_minutes)}</TD>
              <TD className="text-right tabular-nums">{formatMinutes(row.break_minutes)}</TD>
              <TD
                className={cn(
                  'text-right tabular-nums',
                  row.overtime_minutes > 0 && 'font-medium text-violet-700',
                )}
              >
                {formatMinutes(row.overtime_minutes)}
              </TD>
              <TD className={cn('text-right tabular-nums', row.late_count > 0 && 'font-medium text-red-700')}>
                {row.late_count}
              </TD>
              <TD
                className={cn(
                  'text-right tabular-nums',
                  row.missed_break_count > 0 && 'font-medium text-amber-700',
                )}
              >
                {row.missed_break_count}
              </TD>
            </TR>
          ))
        )}
      </TBody>
    </Table>
  );
}
