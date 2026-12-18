import type { MouseEvent } from 'react';
import { cn } from '../../lib/cn';
import {
  dayKeyOf,
  formatDayMonthKey,
  formatLongDayKey,
  formatMinutes,
  formatTime,
  formatWeekdayKey,
  minutesBetween,
} from '../../lib/time';
import type { Employee, Shift } from '../../lib/types';
import { PlusIcon } from '../icons';
import { Skeleton } from '../ui/Skeleton';

interface ShiftsGridProps {
  days: string[];
  today: string;
  employees: Employee[];
  shifts: Shift[];
  loading: boolean;
  onCreate: (employee: Employee, day: string) => void;
  onEdit: (shift: Shift, employee: Employee) => void;
}

const SKELETON_ROWS = 5;
const cellKey = (userId: string, day: string) => `${userId}|${day}`;

const headCell = 'border-b border-slate-200 px-3 py-3 text-left text-xs font-semibold whitespace-nowrap';
const stickyCol = 'sticky left-0 border-r border-slate-200';

/** Weekly planner: one row per employee, one column per day, plus the planned total. */
export function ShiftsGrid({ days, today, employees, shifts, loading, onCreate, onEdit }: ShiftsGridProps) {
  const byCell = new Map<string, Shift[]>();
  const plannedMinutes = new Map<string, number>();
  for (const shift of shifts) {
    const key = cellKey(shift.user_id, dayKeyOf(shift.planned_start));
    byCell.set(key, [...(byCell.get(key) ?? []), shift]);
    if (!shift.cancelled) {
      const minutes = minutesBetween(shift.planned_start, shift.planned_end);
      plannedMinutes.set(shift.user_id, (plannedMinutes.get(shift.user_id) ?? 0) + minutes);
    }
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[60rem] border-separate border-spacing-0 text-sm">
        <caption className="sr-only">Planned shifts per employee and day</caption>
        <thead>
          <tr>
            <th
              scope="col"
              className={cn(headCell, stickyCol, 'z-[2] w-44 bg-slate-50 tracking-wide text-slate-500 uppercase')}
            >
              Employee
            </th>
            {days.map((day) => {
              const isToday = day === today;
              return (
                <th
                  key={day}
                  scope="col"
                  aria-current={isToday ? 'date' : undefined}
                  className={cn(
                    headCell,
                    isToday ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-50 text-slate-500',
                  )}
                >
                  <span className="block tracking-wide uppercase">{formatWeekdayKey(day)}</span>
                  <span className="mt-0.5 flex items-center gap-1.5 font-normal">
                    {formatDayMonthKey(day)}
                    {isToday && (
                      <span className="rounded-full bg-indigo-600 px-1.5 py-px text-[10px] font-semibold text-white">
                        Today
                      </span>
                    )}
                  </span>
                </th>
              );
            })}
            <th
              scope="col"
              className={cn(
                headCell,
                'border-l bg-slate-50 text-right tracking-wide text-slate-500 uppercase',
              )}
            >
              Planned hours
            </th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: SKELETON_ROWS }, (_, r) => (
                <tr key={r}>
                  <td className={cn(stickyCol, 'z-[1] border-b border-b-slate-100 bg-white px-4 py-3')}>
                    <Skeleton className="h-4 w-28" />
                  </td>
                  {days.map((day) => (
                    <td key={day} className="border-b border-slate-100 p-1.5">
                      <div className="flex min-h-16 flex-col gap-1">
                        {(r + day.charCodeAt(9)) % 3 !== 0 && <Skeleton className="h-10 w-full" />}
                      </div>
                    </td>
                  ))}
                  <td className="border-b border-l border-slate-100 border-l-slate-200 px-4 py-3">
                    <Skeleton className="ml-auto h-4 w-14" />
                  </td>
                </tr>
              ))
            : employees.map((employee) => (
                <tr key={employee.id}>
                  <th
                    scope="row"
                    className={cn(
                      stickyCol,
                      'z-[1] border-b border-b-slate-100 bg-white px-4 py-3 text-left align-top font-medium text-slate-900',
                    )}
                  >
                    <span className="block max-w-40 truncate" title={employee.name}>
                      {employee.name}
                    </span>
                  </th>
                  {days.map((day) => (
                    <ShiftCell
                      key={day}
                      employee={employee}
                      day={day}
                      isToday={day === today}
                      shifts={byCell.get(cellKey(employee.id, day)) ?? []}
                      onCreate={() => onCreate(employee, day)}
                      onEdit={(shift) => onEdit(shift, employee)}
                    />
                  ))}
                  <td className="border-b border-l border-slate-100 border-l-slate-200 px-4 py-3 text-right align-top font-semibold whitespace-nowrap text-slate-900 tabular-nums">
                    {formatMinutes(plannedMinutes.get(employee.id) ?? 0)}
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}

interface ShiftCellProps {
  employee: Employee;
  day: string;
  isToday: boolean;
  shifts: Shift[];
  onCreate: () => void;
  onEdit: (shift: Shift) => void;
}

function ShiftCell({ employee, day, isToday, shifts, onCreate, onEdit }: ShiftCellProps) {
  // Clicks on chips and buttons are handled by those elements; the rest of the cell creates a shift.
  const onCellClick = (event: MouseEvent<HTMLTableCellElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    onCreate();
  };

  return (
    <td
      onClick={onCellClick}
      className={cn(
        'group cursor-pointer border-b border-slate-100 p-1.5 align-top transition-colors hover:bg-slate-50',
        isToday && 'bg-indigo-50/40 hover:bg-indigo-50/70',
      )}
    >
      <div className="flex min-h-16 flex-col gap-1">
        {shifts.map((shift) => (
          <ShiftChip key={shift.id} shift={shift} onClick={() => onEdit(shift)} />
        ))}
        <button
          type="button"
          onClick={onCreate}
          aria-label={`Add a shift for ${employee.name} on ${formatLongDayKey(day)}`}
          title="Add shift"
          className={cn(
            'mt-auto flex h-6 w-full items-center justify-center rounded-md border border-dashed border-slate-300 text-slate-400 opacity-0 transition-opacity',
            'group-hover:opacity-100 hover:border-indigo-400 hover:text-indigo-600 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-indigo-600',
            '[@media(hover:none)]:opacity-100',
          )}
        >
          <PlusIcon className="size-4" />
        </button>
      </div>
    </td>
  );
}

function ShiftChip({ shift, onClick }: { shift: Shift; onClick: () => void }) {
  const range = `${formatTime(shift.planned_start)} - ${formatTime(shift.planned_end)}`;
  return (
    <button
      type="button"
      onClick={onClick}
      title={`${range} · ${shift.location}${shift.cancelled ? ' (cancelled)' : ''}`}
      className={cn(
        'w-full rounded-md px-2 py-1 text-left text-xs ring-1 ring-inset transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-indigo-600',
        shift.cancelled
          ? 'bg-slate-50 text-slate-400 line-through ring-slate-200 hover:bg-slate-100'
          : 'bg-indigo-50 text-indigo-900 ring-indigo-200 hover:bg-indigo-100',
      )}
    >
      <span className="block font-semibold whitespace-nowrap tabular-nums">{range}</span>
      <span
        className={cn('block truncate text-[11px]', shift.cancelled ? 'text-slate-400' : 'text-indigo-700/80')}
      >
        {shift.location}
      </span>
      <span className="sr-only">{shift.cancelled ? ', cancelled. Edit shift' : '. Edit shift'}</span>
    </button>
  );
}
