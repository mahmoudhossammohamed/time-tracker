import { ClockedInList } from '../components/dashboard/ClockedInList';
import { HoursByEmployee } from '../components/dashboard/HoursByEmployee';
import { KpiCard } from '../components/dashboard/KpiCard';
import {
  ClockIcon,
  InboxIcon,
  RefreshIcon,
  TrendingUpIcon,
  UsersIcon,
  WarningIcon,
} from '../components/icons';
import { PageHeader } from '../components/PageHeader';
import { Button } from '../components/ui/Button';
import { ErrorState } from '../components/ui/ErrorState';
import {
  useOpenEntries,
  usePendingCount,
  useRefreshDashboard,
  useWeekSummary,
} from '../hooks/useDashboard';
import { errorMessage } from '../lib/api';
import { formatDayKey, formatMinutes } from '../lib/time';

export function DashboardPage() {
  const openEntries = useOpenEntries();
  const summary = useWeekSummary();
  const pending = usePendingCount();
  const { refresh, fetching } = useRefreshDashboard();

  const totals = summary.data?.totals;
  const weekRange = `${formatDayKey(summary.from)} – ${formatDayKey(summary.to)}`;
  const firstError = openEntries.error ?? summary.error ?? pending.error;

  return (
    <>
      <PageHeader
        title="Dashboard"
        description={`This week: ${weekRange} · Updates every 30 seconds`}
        actions={
          <Button
            variant="secondary"
            onClick={() => void refresh()}
            loading={fetching}
            icon={<RefreshIcon className="size-4" />}
          >
            Refresh
          </Button>
        }
      />

      {firstError && (
        <ErrorState
          compact
          title="Some data could not be loaded"
          message={errorMessage(firstError)}
          onRetry={() => void refresh()}
          retrying={fetching}
          className="mb-6"
        />
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          label="Clocked in now"
          icon={<UsersIcon />}
          accent="emerald"
          loading={openEntries.isPending}
          error={openEntries.isError}
          value={openEntries.data?.length ?? 0}
          hint="Open time entries"
        />
        <KpiCard
          label="Hours this week"
          icon={<ClockIcon />}
          accent="indigo"
          loading={summary.isPending}
          error={summary.isError}
          value={formatMinutes(totals?.worked_minutes ?? 0)}
          hint={`${totals?.entries_count ?? 0} completed entries`}
        />
        <KpiCard
          label="Overtime this week"
          icon={<TrendingUpIcon />}
          accent="violet"
          loading={summary.isPending}
          error={summary.isError}
          value={formatMinutes(totals?.overtime_minutes ?? 0)}
          hint="Beyond the daily target"
        />
        <KpiCard
          label="Late arrivals this week"
          icon={<WarningIcon />}
          accent="amber"
          loading={summary.isPending}
          error={summary.isError}
          value={totals?.late_count ?? 0}
          hint="Clock-ins after the shift start"
        />
        <KpiCard
          label="Pending approvals"
          icon={<InboxIcon />}
          accent="sky"
          loading={pending.isPending}
          error={pending.isError}
          value={pending.data ?? 0}
          hint="Entries waiting for review"
        />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <ClockedInList
          entries={openEntries.data}
          loading={openEntries.isPending}
          error={openEntries.error}
          onRetry={() => void openEntries.refetch()}
          retrying={openEntries.isFetching}
        />
        <HoursByEmployee
          employees={summary.data?.per_employee}
          loading={summary.isPending}
          error={summary.error}
          onRetry={() => void summary.refetch()}
          retrying={summary.isFetching}
        />
      </div>
    </>
  );
}
