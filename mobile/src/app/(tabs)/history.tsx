import { useCallback, useMemo, useState } from 'react';
import { FlatList, RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { DayHeader } from '@/components/DayHeader';
import { EmptyState } from '@/components/EmptyState';
import { ErrorBanner } from '@/components/ErrorBanner';
import { ErrorState } from '@/components/ErrorState';
import { ListSkeleton } from '@/components/ListSkeleton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { SegmentedControl } from '@/components/SegmentedControl';
import { EntryRow } from '@/components/history/EntryRow';
import { WeekCard, type WeekGroup } from '@/components/history/WeekCard';
import { useMyEntries } from '@/hooks/useMyEntries';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { errorMessage } from '@/lib/api';
import { cairoDayKey, formatMinutes, weekStartKey } from '@/lib/time';
import type { HistoryEntry } from '@/types/api';
import { colors, fontSize, layout, spacing } from '@/theme';

type HistoryView = 'day' | 'week';

const VIEW_OPTIONS = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
] as const;

interface DaySection {
  key: string;
  data: HistoryEntry[];
  worked: number;
}

/** Entries arrive newest first, so consecutive grouping keeps both groups and rows in order. */
function groupBy(entries: HistoryEntry[], keyOf: (e: HistoryEntry) => string): WeekGroup[] {
  const groups: WeekGroup[] = [];
  for (const e of entries) {
    const key = keyOf(e);
    const last = groups[groups.length - 1];
    if (last?.key === key) last.entries.push(e);
    else groups.push({ key, entries: [e] });
  }
  return groups;
}

export default function HistoryScreen() {
  const [view, setView] = useState<HistoryView>('day');
  const [expanded, setExpanded] = useState<ReadonlySet<string>>(() => new Set());
  const query = useMyEntries();
  const { refreshing, onRefresh } = usePullToRefresh(query.refetch);

  const entries = useMemo(() => {
    const seen = new Set<string>();
    const out: HistoryEntry[] = [];
    for (const page of query.data?.pages ?? []) {
      for (const e of page.items) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        out.push(e);
      }
    }
    return out;
  }, [query.data]);

  const days = useMemo<DaySection[]>(
    () =>
      groupBy(entries, (e) => cairoDayKey(e.clock_in)).map((g) => ({
        key: g.key,
        data: g.entries,
        worked: g.entries.reduce((sum, e) => sum + e.worked_minutes, 0),
      })),
    [entries],
  );
  const weeks = useMemo<WeekGroup[]>(
    () => groupBy(entries, (e) => weekStartKey(cairoDayKey(e.clock_in))),
    [entries],
  );

  const toggleWeek = useCallback((key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const todayKey = cairoDayKey(Date.now());
  const hasData = query.data !== undefined;
  const refreshFailed = hasData && query.isError && !query.isFetchNextPageError;

  const header = (
    <View style={styles.top}>
      <ScreenHeader title="History" subtitle="Your clocked time, newest first" />
      <SegmentedControl options={VIEW_OPTIONS} value={view} onChange={setView} />
      {refreshFailed ? (
        <ErrorBanner
          title="Could not refresh"
          message={`${errorMessage(query.error)} Pull down to try again.`}
        />
      ) : null}
    </View>
  );

  const empty = (
    <View style={styles.empty}>
      {query.isPending ? (
        <ListSkeleton />
      ) : !hasData ? (
        <ErrorState
          title="Could not load your history"
          message={errorMessage(query.error)}
          onRetry={() => query.refetch()}
          retrying={query.isFetching}
        />
      ) : (
        <EmptyState
          icon="time-outline"
          title="No time entries yet"
          message="Your clock ins will appear here."
        />
      )}
    </View>
  );

  const footer =
    query.hasNextPage || query.isFetchNextPageError ? (
      <View style={styles.footer}>
        {query.isFetchNextPageError ? (
          <Text style={styles.footerError}>{errorMessage(query.error)}</Text>
        ) : null}
        <Button
          title={query.isFetchNextPageError ? 'Try again' : 'Load more'}
          variant="secondary"
          icon="chevron-down"
          loading={query.isFetchingNextPage}
          onPress={() => void query.fetchNextPage()}
          fullWidth
        />
      </View>
    ) : undefined;

  const refreshControl = (
    <RefreshControl
      refreshing={refreshing}
      onRefresh={onRefresh}
      tintColor={colors.primary}
      colors={[colors.primary]}
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      {view === 'day' ? (
        <SectionList
          key="day"
          sections={days}
          keyExtractor={(item) => item.id}
          stickySectionHeadersEnabled
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
          renderSectionHeader={({ section }) => (
            <DayHeader
              dayKey={section.key}
              todayKey={todayKey}
              right={`${formatMinutes(section.worked)} worked`}
            />
          )}
          renderItem={({ item }) => (
            <Card>
              <EntryRow entry={item} />
            </Card>
          )}
          ItemSeparatorComponent={Separator}
          refreshControl={refreshControl}
        />
      ) : (
        <FlatList
          key="week"
          data={weeks}
          keyExtractor={(item) => item.key}
          contentContainerStyle={styles.content}
          ListHeaderComponent={header}
          ListHeaderComponentStyle={styles.listHeader}
          ListEmptyComponent={empty}
          ListFooterComponent={footer}
          renderItem={({ item, index }) => (
            <WeekCard
              week={item}
              expanded={expanded.has(item.key)}
              onToggle={() => toggleWeek(item.key)}
              maybeIncomplete={index === weeks.length - 1 && query.hasNextPage}
            />
          )}
          ItemSeparatorComponent={Separator}
          refreshControl={refreshControl}
        />
      )}
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    paddingHorizontal: layout.screenPadding,
    paddingTop: layout.screenPadding,
    paddingBottom: spacing.xxxl,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  top: { gap: spacing.lg },
  listHeader: { marginBottom: spacing.lg },
  empty: { paddingTop: spacing.lg },
  separator: { height: spacing.md },
  footer: { gap: spacing.sm, paddingTop: spacing.lg },
  footerError: { fontSize: fontSize.sm, color: colors.danger, textAlign: 'center' },
});
