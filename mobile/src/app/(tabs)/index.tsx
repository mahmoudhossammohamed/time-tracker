import { useState, type ReactNode } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { Badge } from '@/components/Badge';
import { ErrorBanner } from '@/components/ErrorBanner';
import { ErrorState } from '@/components/ErrorState';
import { useToast } from '@/components/Toast';
import { BreakCard } from '@/components/clock/BreakCard';
import { BreakRulesCard } from '@/components/clock/BreakRulesCard';
import { ClockButton } from '@/components/clock/ClockButton';
import { ClockOutSummaryCard } from '@/components/clock/ClockOutSummaryCard';
import { ClockSkeleton } from '@/components/clock/ClockSkeleton';
import { TodayPlanCard } from '@/components/clock/TodayPlanCard';
import { currentEntryKey, useCurrentEntry } from '@/hooks/useCurrentEntry';
import { myEntriesKey } from '@/hooks/useMyEntries';
import { useServerNow } from '@/hooks/useServerNow';
import { api, errorMessage, isApiError } from '@/lib/api';
import { formatLongDate, formatTime, greetingFor, liveEntryTimes } from '@/lib/time';
import type { Break, ClockInResponse, ClockOutResponse } from '@/types/api';
import { colors, fontSize, fontWeight, layout, spacing } from '@/theme';

export default function ClockScreen() {
  const { user } = useAuth();
  const toast = useToast();
  const queryClient = useQueryClient();
  const current = useCurrentEntry();
  const data = current.data;
  const entry = data?.entry ?? null;

  const now = useServerNow(data?.clockOffsetMs ?? 0, entry !== null);
  const live = entry ? liveEntryTimes(entry.clock_in, entry.breaks, now) : null;

  const [pulling, setPulling] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [summary, setSummary] = useState<ClockOutResponse | null>(null);

  // Clock actions change today's entry and the history list.
  const refresh = () =>
    Promise.all([
      queryClient.invalidateQueries({ queryKey: currentEntryKey }),
      queryClient.invalidateQueries({ queryKey: myEntriesKey }),
    ]);

  const onActionError = (e: unknown) => {
    if (isApiError(e) && e.statusCode === 409) {
      // The server state differs from what we showed; the query is refreshed in onSettled.
      toast.show(e.message, 'warning');
      return;
    }
    setActionError(errorMessage(e));
  };

  const clockIn = useMutation({
    mutationFn: () => api<ClockInResponse>('POST', '/time-entries/clock-in', {}),
    onMutate: () => {
      setActionError(null);
      setSummary(null);
    },
    onSuccess: (res) => {
      if (res.is_late) toast.show(`Clocked in at ${formatTime(res.clock_in)}, marked late`, 'warning');
      else toast.show(`Clocked in at ${formatTime(res.clock_in)}`, 'success');
    },
    onError: onActionError,
    onSettled: refresh,
  });

  const clockOut = useMutation({
    mutationFn: () => api<ClockOutResponse>('POST', '/time-entries/clock-out', {}),
    onMutate: () => setActionError(null),
    onSuccess: (res) => {
      setSummary(res);
      toast.show(`Clocked out at ${res.clock_out ? formatTime(res.clock_out) : ''}`.trim(), 'success');
    },
    onError: onActionError,
    onSettled: refresh,
  });

  const startBreak = useMutation({
    mutationFn: (entryId: string) => api<Break>('POST', `/time-entries/${entryId}/breaks`, {}),
    onMutate: () => setActionError(null),
    onError: onActionError,
    onSettled: refresh,
  });

  const endBreak = useMutation({
    mutationFn: (breakId: string) => api<Break>('PATCH', `/breaks/${breakId}/end`, {}),
    onMutate: () => setActionError(null),
    onError: onActionError,
    onSettled: refresh,
  });

  const busy = clockIn.isPending || clockOut.isPending || startBreak.isPending || endBreak.isPending;

  const onPull = async () => {
    setPulling(true);
    try {
      await current.refetch();
    } finally {
      setPulling(false);
    }
  };

  const firstName = user?.name?.trim().split(/\s+/)[0];
  const status = !entry
    ? { label: 'Off the clock', tone: 'neutral' as const }
    : live?.runningBreak
      ? { label: 'On break', tone: 'warning' as const }
      : { label: 'Working', tone: 'success' as const };

  let body: ReactNode;
  if (current.isPending) {
    body = <ClockSkeleton />;
  } else if (!data) {
    body = (
      <ErrorState
        title="Could not load your day"
        message={errorMessage(current.error)}
        onRetry={() => current.refetch()}
        retrying={current.isFetching}
      />
    );
  } else {
    const shift = entry?.shift ?? data.shift ?? data.today_shifts[0] ?? null;
    const clockInAt = entry?.clock_in ?? summary?.clock_in ?? null;
    const linkedShiftId = entry ? entry.shift_id : (summary?.shift_id ?? null);
    const otherShifts = shift
      ? data.today_shifts.filter((s) => s.id !== shift.id).length
      : data.today_shifts.length;

    body = (
      <View style={styles.sections}>
        <View style={styles.hero}>
          <ClockButton
            clockedIn={entry !== null}
            workedMs={live?.workedMs ?? 0}
            onBreak={live?.runningBreak != null}
            onPress={() => (entry ? clockOut.mutate() : clockIn.mutate())}
            loading={clockIn.isPending || clockOut.isPending}
            disabled={busy}
          />
          <Text style={styles.heroHint}>
            {entry
              ? `Clocked in at ${formatTime(entry.clock_in)}`
              : 'Tap to start your working day'}
          </Text>
        </View>

        {summary && !entry ? (
          <ClockOutSummaryCard result={summary} onDismiss={() => setSummary(null)} />
        ) : null}

        {entry && live ? (
          <BreakCard
            runningBreak={live.runningBreak}
            runningBreakMs={live.runningBreakMs}
            totalBreakMs={live.breakMs}
            breakCount={entry.breaks.length}
            onStart={() => startBreak.mutate(entry.id)}
            onEnd={() => live.runningBreak && endBreak.mutate(live.runningBreak.id)}
            loading={startBreak.isPending || endBreak.isPending}
            disabled={busy}
          />
        ) : null}

        <TodayPlanCard
          shift={shift}
          otherShifts={otherShifts}
          clockIn={clockInAt}
          linkedToShift={!!shift && linkedShiftId === shift.id}
        />

        <BreakRulesCard
          rules={data.break_rules}
          spanMinutes={live ? Math.floor(live.spanMs / 60_000) : null}
          takenMinutes={live ? Math.floor(live.breakMs / 60_000) : 0}
        />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={pulling}
            onRefresh={onPull}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.greeting} numberOfLines={1}>
              {greetingFor(now)}
              {firstName ? `, ${firstName}` : ''}
            </Text>
            <Text style={styles.date}>{formatLongDate(now)}</Text>
          </View>
          {data ? <Badge label={status.label} tone={status.tone} /> : null}
        </View>

        <ErrorBanner message={actionError} onDismiss={() => setActionError(null)} />
        {data && current.isError ? (
          <ErrorBanner
            title="Could not refresh"
            message={`${errorMessage(current.error)} Pull down to try again.`}
          />
        ) : null}

        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    padding: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    gap: spacing.lg,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  headerText: { flex: 1, gap: spacing.xxs },
  greeting: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, color: colors.text },
  date: { fontSize: fontSize.sm, color: colors.textMuted },
  sections: { gap: spacing.lg },
  hero: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  heroHint: { fontSize: fontSize.sm, color: colors.textMuted },
});
