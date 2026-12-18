import { Fragment } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Card } from '@/components/Card';
import { addDaysToKey, cairoDayKey, formatMinutes, formatShortDayKey } from '@/lib/time';
import type { HistoryEntry } from '@/types/api';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';
import { EntryRow } from './EntryRow';

export interface WeekGroup {
  /** Monday of the week, 'YYYY-MM-DD' (Cairo). */
  key: string;
  entries: HistoryEntry[];
}

interface WeekCardProps {
  week: WeekGroup;
  expanded: boolean;
  onToggle: () => void;
  /** True when older entries are not loaded yet, so this week may be incomplete. */
  maybeIncomplete?: boolean;
}

export function WeekCard({ week, expanded, onToggle, maybeIncomplete = false }: WeekCardProps) {
  const totals = week.entries.reduce(
    (t, e) => ({
      worked: t.worked + e.worked_minutes,
      break: t.break + e.break_minutes,
      overtime: t.overtime + e.overtime_minutes,
    }),
    { worked: 0, break: 0, overtime: 0 },
  );
  const days = new Set(week.entries.map((e) => cairoDayKey(e.clock_in)));
  const lateDays = new Set(
    week.entries.filter((e) => e.is_late === true).map((e) => cairoDayKey(e.clock_in)),
  );
  const range = `${formatShortDayKey(week.key)} – ${formatShortDayKey(addDaysToKey(week.key, 6))}`;

  return (
    <Card>
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={`Week ${range}, worked ${formatMinutes(totals.worked)}`}
        accessibilityHint={expanded ? 'Hides the entries' : 'Shows the entries'}
        accessibilityState={{ expanded }}
        style={({ pressed }) => [styles.header, pressed && styles.pressed]}
      >
        <View style={styles.headerText}>
          <Text style={styles.range}>{range}</Text>
          <Text style={styles.sub}>
            {week.entries.length} {week.entries.length === 1 ? 'entry' : 'entries'}
          </Text>
        </View>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={20}
          color={colors.gray500}
        />
      </Pressable>

      <View style={styles.grid}>
        <Stat label="Worked" value={formatMinutes(totals.worked)} color={colors.primary} />
        <Stat label="Break" value={formatMinutes(totals.break)} color={colors.warningDark} />
        <Stat
          label="Overtime"
          value={formatMinutes(totals.overtime)}
          color={totals.overtime > 0 ? colors.successDark : colors.gray700}
        />
        <Stat label="Days worked" value={String(days.size)} color={colors.gray800} />
        <Stat
          label="Late days"
          value={String(lateDays.size)}
          color={lateDays.size > 0 ? colors.danger : colors.gray800}
        />
      </View>

      {maybeIncomplete ? (
        <Text style={styles.hint}>Older entries of this week may not be loaded yet.</Text>
      ) : null}

      {expanded ? (
        <View style={styles.entries}>
          {week.entries.map((e) => (
            <Fragment key={e.id}>
              <View style={styles.divider} />
              <EntryRow entry={e} showDate />
            </Fragment>
          ))}
        </View>
      ) : null}
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginHorizontal: -spacing.sm,
    marginTop: -spacing.sm,
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  pressed: { backgroundColor: colors.gray100 },
  headerText: { flex: 1, gap: spacing.xxs },
  range: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold, color: colors.text },
  sub: { fontSize: fontSize.sm, color: colors.textMuted },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  stat: {
    flexGrow: 1,
    flexBasis: '30%',
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.gray50,
  },
  statValue: { fontSize: fontSize.md, fontWeight: fontWeight.bold, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: fontSize.xs, color: colors.textMuted },
  hint: { fontSize: fontSize.xs, color: colors.textMuted },
  entries: { gap: spacing.md },
  divider: { height: 1, backgroundColor: colors.border },
});
