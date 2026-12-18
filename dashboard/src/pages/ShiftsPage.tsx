import { useState } from 'react';
import { ChevronLeftIcon, ChevronRightIcon, RefreshIcon, UsersIcon } from '../components/icons';
import { PageHeader } from '../components/PageHeader';
import { ShiftModal, type ShiftModalTarget } from '../components/shifts/ShiftModal';
import { ShiftsGrid } from '../components/shifts/ShiftsGrid';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { useEmployees } from '../hooks/useEmployees';
import { useWeekShifts } from '../hooks/useShifts';
import { errorMessage } from '../lib/api';
import { addDaysToKey, formatDayKey, todayKey, weekDayKeys, weekStartKey } from '../lib/time';

export function ShiftsPage() {
  const [weekStart, setWeekStart] = useState(weekStartKey);
  const [target, setTarget] = useState<ShiftModalTarget | null>(null);

  const shifts = useWeekShifts(weekStart);
  const employeesQuery = useEmployees();

  const days = weekDayKeys(weekStart);
  const today = todayKey();
  const isCurrentWeek = weekStart === weekStartKey();
  const employees = (employeesQuery.data ?? [])
    .filter((e) => e.role === 'employee')
    .sort((a, b) => a.name.localeCompare(b.name));

  const loading = shifts.isPending || employeesQuery.isPending;
  const fetching = shifts.isFetching || employeesQuery.isFetching;
  const loadError =
    (employeesQuery.isError && !employeesQuery.data ? employeesQuery.error : null) ??
    (shifts.isError && !shifts.data ? shifts.error : null);
  const refetch = () => {
    void employeesQuery.refetch();
    void shifts.refetch();
  };

  let body;
  if (loadError) {
    body = (
      <ErrorState
        title="Could not load shifts"
        message={errorMessage(loadError)}
        onRetry={refetch}
        retrying={fetching}
      />
    );
  } else if (!loading && employees.length === 0) {
    body = (
      <EmptyState
        icon={<UsersIcon />}
        title="No employees yet"
        description="Employees appear here once they have an account."
      />
    );
  } else {
    body = (
      <ShiftsGrid
        days={days}
        today={today}
        employees={employees}
        shifts={shifts.data ?? []}
        loading={loading}
        onCreate={(employee, day) => setTarget({ mode: 'create', employee, day })}
        onEdit={(shift, employee) => setTarget({ mode: 'edit', shift, employeeName: employee.name })}
      />
    );
  }

  return (
    <>
      <PageHeader
        title="Shifts"
        description="Plan the week: click an empty part of a day to add a shift, or a shift to edit it. Times are in Cairo time."
        actions={
          <Button
            variant="secondary"
            onClick={refetch}
            loading={fetching && !loading}
            icon={<RefreshIcon className="size-4" />}
          >
            Refresh
          </Button>
        }
      />

      <Card className="mb-6 flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setWeekStart((w) => addDaysToKey(w, -7))}
            aria-label="Previous week"
            title="Previous week"
            icon={<ChevronLeftIcon className="size-4" />}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setWeekStart(weekStartKey())}
            disabled={isCurrentWeek}
          >
            This week
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setWeekStart((w) => addDaysToKey(w, 7))}
            aria-label="Next week"
            title="Next week"
            icon={<ChevronRightIcon className="size-4" />}
          />
        </div>
        <p className="text-sm font-semibold text-slate-900" aria-live="polite">
          {formatDayKey(days[0])} – {formatDayKey(days[6])}
        </p>
      </Card>

      <Card className="overflow-hidden">{body}</Card>

      <ShiftModal target={target} onClose={() => setTarget(null)} />
    </>
  );
}
