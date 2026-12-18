import { useMemo } from 'react';
import { RefreshControl, SectionList, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { DayHeader } from '@/components/DayHeader';
import { EmptyState } from '@/components/EmptyState';
import { ErrorBanner } from '@/components/ErrorBanner';
import { ErrorState } from '@/components/ErrorState';
import { ListSkeleton } from '@/components/ListSkeleton';
import { ScreenHeader } from '@/components/ScreenHeader';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { api, errorMessage } from '@/lib/api';
import { cairoDayKey, formatMinutes, formatTime, minutesBetween } from '@/lib/time';
import type { Shift } from '@/types/api';
import { colors, fontSize, fontWeight, layout, spacing } from '@/theme';

interface DaySection {
  key: string;
  data: Shift[];
}

/** Groups shifts (already sorted by start) by the Cairo day they start on. */
function groupByDay(shifts: Shift[]): DaySection[] {
  const sections: DaySection[] = [];
  for (const shift of shifts) {
    const key = cairoDayKey(shift.planned_start);
    const last = sections[sections.length - 1];
    if (last?.key === key) last.data.push(shift);
    else sections.push({ key, data: [shift] });
  }
  return sections;
}

export default function ShiftsScreen() {
  const query = useQuery({
    queryKey: ['shifts', 'my'],
    queryFn: () => api<Shift[]>('GET', '/shifts/my'),
  });
  const { refreshing, onRefresh } = usePullToRefresh(query.refetch);
  const sections = useMemo(() => groupByDay(query.data ?? []), [query.data]);
  const todayKey = cairoDayKey(Date.now());

  const empty = query.isPending ? (
    <ListSkeleton />
  ) : !query.data ? (
    <ErrorState
      title="Could not load your shifts"
      message={errorMessage(query.error)}
      onRetry={() => query.refetch()}
      retrying={query.isFetching}
    />
  ) : (
    <EmptyState
      icon="calendar-clear-outline"
      title="No upcoming shifts"
      message="Shifts planned for the next 14 days will appear here."
    />
  );

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={styles.top}>
            <ScreenHeader title="Shifts" subtitle="Today and the next 14 days" />
            {query.data && query.isError ? (
              <ErrorBanner
                title="Could not refresh"
                message={`${errorMessage(query.error)} Pull down to try again.`}
              />
            ) : null}
          </View>
        }
        ListEmptyComponent={<View style={styles.empty}>{empty}</View>}
        renderSectionHeader={({ section }) => (
          <DayHeader
            dayKey={section.key}
            todayKey={todayKey}
            right={`${section.data.length} ${section.data.length === 1 ? 'shift' : 'shifts'}`}
          />
        )}
        renderItem={({ item, section }) => (
          <ShiftCard shift={item} isToday={section.key === todayKey} />
        )}
        ItemSeparatorComponent={Separator}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      />
    </SafeAreaView>
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

function ShiftCard({ shift, isToday }: { shift: Shift; isToday: boolean }) {
  const duration = formatMinutes(minutesBetween(shift.planned_start, shift.planned_end));
  const range = `${formatTime(shift.planned_start)} – ${formatTime(shift.planned_end)}`;
  return (
    <Card style={isToday && styles.todayCard}>
      <View
        style={styles.row}
        accessible
        accessibilityLabel={`${isToday ? 'Today, ' : ''}${range}, ${duration}, at ${shift.location}`}
      >
        <View style={styles.main}>
          <Text style={styles.range}>{range}</Text>
          <View style={styles.meta}>
            <Ionicons name="hourglass-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText}>{duration}</Text>
          </View>
          <View style={styles.meta}>
            <Ionicons name="location-outline" size={14} color={colors.textMuted} />
            <Text style={styles.metaText} numberOfLines={1}>
              {shift.location}
            </Text>
          </View>
        </View>
        {isToday ? <Badge label="Today" tone="primary" /> : null}
      </View>
    </Card>
  );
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
  empty: { paddingTop: spacing.lg },
  separator: { height: spacing.md },
  todayCard: { borderWidth: 2, borderColor: colors.primary },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  main: { flex: 1, gap: spacing.xs },
  range: {
    fontSize: fontSize.xl,
    fontWeight: fontWeight.bold,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  meta: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  metaText: { flexShrink: 1, fontSize: fontSize.sm, color: colors.textMuted },
});
