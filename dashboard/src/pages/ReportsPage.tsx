import { useState } from 'react';
import { toast } from 'sonner';
import {
  AlertIcon,
  ChartIcon,
  ClockIcon,
  CoffeeIcon,
  DownloadIcon,
  ListIcon,
  RefreshIcon,
  TrendingUpIcon,
  WarningIcon,
} from '../components/icons';
import { KpiCard } from '../components/dashboard/KpiCard';
import { PageHeader } from '../components/PageHeader';
import { EmployeeReportTable } from '../components/reports/EmployeeReportTable';
import { ReportFiltersBar, type RangePreset } from '../components/reports/ReportFiltersBar';
import { Button } from '../components/ui/Button';
import { Card, CardHeader } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { useEmployees } from '../hooks/useEmployees';
import { useExportReport, useReportSummary, type ReportFilters } from '../hooks/useReports';
import { errorMessage } from '../lib/api';
import {
  addDaysToKey,
  daysInRange,
  formatDayKey,
  formatMinutes,
  isValidDayKey,
  lastWeekStartKey,
  monthStartKey,
  todayKey,
  weekStartKey,
} from '../lib/time';

const MAX_RANGE_DAYS = 93;

const PRESETS: RangePreset[] = [
  { label: 'This week', range: () => ({ from: weekStartKey(), to: todayKey() }) },
  {
    label: 'Last week',
    range: () => {
      const from = lastWeekStartKey();
      return { from, to: addDaysToKey(from, 6) };
    },
  },
  { label: 'This month', range: () => ({ from: monthStartKey(), to: todayKey() }) },
];

function validateRange(from: string, to: string): string | undefined {
  if (!isValidDayKey(from) || !isValidDayKey(to)) return 'Pick a valid from and to date.';
  if (from > to) return 'The from date cannot be after the to date.';
  if (daysInRange(from, to) > MAX_RANGE_DAYS) return `The range can be at most ${MAX_RANGE_DAYS} days.`;
  return undefined;
}

/** Starts a browser download for a (signed) URL without leaving the page. */
function startDownload(url: string, filename: string) {
  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}

export function ReportsPage() {
  const [filters, setFilters] = useState<ReportFilters>(() => ({
    from: weekStartKey(),
    to: todayKey(),
    userId: '',
  }));

  const rangeError = validateRange(filters.from, filters.to);
  const summary = useReportSummary(filters, !rangeError);
  const employees = useEmployees();
  const exportReport = useExportReport();

  const data = summary.data;
  const loading = !rangeError && summary.isPending;
  const failed = !rangeError && summary.isError && !data;
  const totals = data?.totals;
  const hasEntries = (totals?.entries_count ?? 0) > 0;

  const onExport = () => {
    if (rangeError) return;
    exportReport.mutate(filters, {
      onSuccess: (result) => {
        startDownload(result.url, result.filename);
        toast.success(`Export ready: ${result.rows} ${result.rows === 1 ? 'row' : 'rows'}`);
      },
      onError: (err) => toast.error(errorMessage(err, 'Could not export the report')),
    });
  };

  const kpis = [
    { label: 'Entries', value: totals?.entries_count ?? 0, icon: <ListIcon className="size-5" />, accent: 'indigo' },
    {
      label: 'Worked',
      value: formatMinutes(totals?.worked_minutes ?? 0),
      icon: <ClockIcon className="size-5" />,
      accent: 'emerald',
    },
    {
      label: 'Breaks',
      value: formatMinutes(totals?.break_minutes ?? 0),
      icon: <CoffeeIcon className="size-5" />,
      accent: 'sky',
    },
    {
      label: 'Overtime',
      value: formatMinutes(totals?.overtime_minutes ?? 0),
      icon: <TrendingUpIcon className="size-5" />,
      accent: 'violet',
    },
    { label: 'Late arrivals', value: totals?.late_count ?? 0, icon: <AlertIcon className="size-5" />, accent: 'amber' },
    {
      label: 'Missed breaks',
      value: totals?.missed_break_count ?? 0,
      icon: <WarningIcon className="size-5" />,
      accent: 'amber',
    },
  ] as const;

  let tableBody;
  if (rangeError) {
    tableBody = (
      <EmptyState icon={<AlertIcon />} title="Adjust the date range" description={rangeError} />
    );
  } else if (failed) {
    tableBody = (
      <ErrorState
        title="Could not load the report"
        message={errorMessage(summary.error)}
        onRetry={() => void summary.refetch()}
        retrying={summary.isFetching}
      />
    );
  } else if (!loading && !hasEntries) {
    tableBody = (
      <EmptyState
        icon={<ChartIcon />}
        title="No finished entries in this range"
        description="Only finished time entries are counted. Try a wider range or another employee."
      />
    );
  } else {
    tableBody = <EmployeeReportTable rows={data?.per_employee ?? []} loading={loading} />;
  }

  return (
    <>
      <PageHeader
        title="Reports"
        description="Totals of finished time entries per employee. Dates are in Cairo time."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => void summary.refetch()}
              disabled={!!rangeError}
              loading={summary.isFetching && !loading}
              icon={<RefreshIcon className="size-4" />}
            >
              Refresh
            </Button>
            <Button
              onClick={onExport}
              disabled={!!rangeError}
              loading={exportReport.isPending}
              icon={<DownloadIcon className="size-4" />}
            >
              {exportReport.isPending ? 'Exporting…' : 'Export CSV'}
            </Button>
          </>
        }
      />

      <Card className="mb-6 p-4">
        <ReportFiltersBar
          values={filters}
          onChange={setFilters}
          presets={PRESETS}
          employees={employees.data}
          employeesLoading={employees.isPending}
          rangeError={rangeError}
        />
      </Card>

      {!rangeError && summary.isError && data && (
        <ErrorState
          compact
          className="mb-6"
          title="Could not refresh the report"
          message={errorMessage(summary.error)}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      )}

      <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {kpis.map((kpi) => (
          <KpiCard
            key={kpi.label}
            label={kpi.label}
            value={rangeError ? '—' : kpi.value}
            icon={kpi.icon}
            accent={kpi.accent}
            loading={loading}
            error={failed}
          />
        ))}
      </div>

      <Card className="overflow-hidden">
        <CardHeader
          title="Per employee"
          description={
            rangeError
              ? 'Fix the date range to see the report.'
              : `${formatDayKey(filters.from)} – ${formatDayKey(filters.to)} · click a column to sort`
          }
        />
        <div>{tableBody}</div>
      </Card>
    </>
  );
}
