import { useState } from 'react';
import { ClockIcon, RefreshIcon } from '../components/icons';
import { PageHeader } from '../components/PageHeader';
import { CorrectEntryModal } from '../components/time-entries/CorrectEntryModal';
import { TimeEntriesTable } from '../components/time-entries/TimeEntriesTable';
import {
  TimeEntryFiltersBar,
  type FilterValues,
} from '../components/time-entries/TimeEntryFiltersBar';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { Pagination } from '../components/ui/Pagination';
import { useEmployees } from '../hooks/useEmployees';
import { useShiftStarts } from '../hooks/useShiftStarts';
import { TIME_ENTRIES_PAGE_SIZE, useTimeEntries } from '../hooks/useTimeEntries';
import { errorMessage } from '../lib/api';
import { addDaysToKey, todayKey } from '../lib/time';
import type { TimeEntry } from '../lib/types';

function defaultFilters(): FilterValues {
  const to = todayKey();
  return { from: addDaysToKey(to, -13), to, userId: '', status: '' };
}

export function TimeEntriesPage() {
  const [filters, setFilters] = useState<FilterValues>(defaultFilters);
  const [page, setPage] = useState(1);
  const [correcting, setCorrecting] = useState<TimeEntry | null>(null);

  const rangeInvalid = Boolean(filters.from && filters.to && filters.from > filters.to);
  const entries = useTimeEntries({ ...filters, page }, !rangeInvalid);
  const employees = useEmployees();
  const shiftStarts = useShiftStarts(entries.data?.items);

  const updateFilters = (next: FilterValues) => {
    setFilters(next);
    setPage(1);
  };

  const items = entries.data?.items ?? [];
  const total = entries.data?.total ?? 0;
  const showSkeleton = entries.isPending && !rangeInvalid;

  let body;
  if (rangeInvalid) {
    body = (
      <EmptyState
        title="Invalid date range"
        description="The start date must be on or before the end date."
      />
    );
  } else if (entries.isError && !entries.data) {
    body = (
      <ErrorState
        title="Could not load time entries"
        message={errorMessage(entries.error)}
        onRetry={() => void entries.refetch()}
        retrying={entries.isFetching}
      />
    );
  } else if (!showSkeleton && items.length === 0) {
    body = (
      <EmptyState
        icon={<ClockIcon />}
        title="No entries match these filters"
        description="Try a wider date range or a different employee or status."
        action={
          page > 1 ? (
            <Button variant="secondary" size="sm" onClick={() => setPage(1)}>
              Go to the first page
            </Button>
          ) : undefined
        }
      />
    );
  } else {
    body = (
      <>
        {entries.isError && (
          <ErrorState
            compact
            title="Could not refresh time entries"
            message={errorMessage(entries.error)}
            onRetry={() => void entries.refetch()}
            retrying={entries.isFetching}
            className="m-4"
          />
        )}
        <div className={entries.isPlaceholderData ? 'opacity-60 transition-opacity' : undefined}>
          <TimeEntriesTable
            entries={items}
            loading={showSkeleton}
            shiftStarts={shiftStarts.starts}
            onCorrect={setCorrecting}
          />
        </div>
        {!showSkeleton && (
          <Pagination
            page={page}
            pageSize={TIME_ENTRIES_PAGE_SIZE}
            total={total}
            onPageChange={setPage}
            disabled={entries.isFetching}
          />
        )}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="Time Entries"
        description="Review, approve and correct employee time entries. Times are shown in Cairo time."
        actions={
          <Button
            variant="secondary"
            onClick={() => void entries.refetch()}
            loading={entries.isFetching && !entries.isPending}
            disabled={rangeInvalid}
            icon={<RefreshIcon className="size-4" />}
          >
            Refresh
          </Button>
        }
      />

      <Card className="mb-6 p-4">
        <TimeEntryFiltersBar
          values={filters}
          onChange={updateFilters}
          onReset={() => updateFilters(defaultFilters())}
          employees={employees.data}
          employeesLoading={employees.isPending}
          dateError={rangeInvalid ? 'Must be on or before the end date' : undefined}
        />
      </Card>

      <Card className="overflow-hidden">{body}</Card>

      <CorrectEntryModal entry={correcting} onClose={() => setCorrecting(null)} />
    </>
  );
}
