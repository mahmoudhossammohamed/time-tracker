import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Badge } from '@/components/Badge';
import { StatusBadge } from '@/components/StatusBadge';
import { cairoDayKey, formatDayKey, formatMinutes, formatTime } from '@/lib/time';
import type { HistoryEntry } from '@/types/api';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface EntryRowProps {
  entry: HistoryEntry;
  /** Prefix the times with the weekday and date (used inside week cards). */
  showDate?: boolean;
}

/** One time entry: times, worked and break time, status and flags. */
export function EntryRow({ entry, showDate = false }: EntryRowProps) {
  const open = entry.clock_out === null;
  const range = `${formatTime(entry.clock_in)} – ${entry.clock_out ? formatTime(entry.clock_out) : 'now'}`;
  const note = entry.status === 'corrected' ? entry.correction_note?.trim() : null;
  const hasChips =
    entry.is_late === true || entry.overtime_minutes > 0 || entry.break_shortfall_minutes > 0;

  return (
    <View style={styles.row}>
      <View style={styles.top}>
        <View style={styles.times}>
          {showDate ? (
            <Text style={styles.date}>{formatDayKey(cairoDayKey(entry.clock_in))}</Text>
          ) : null}
          <Text style={styles.range}>{range}</Text>
        </View>
        {open ? <Badge label="In progress" tone="primary" /> : <StatusBadge status={entry.status} />}
      </View>

      <View style={styles.stats}>
        <Stat icon="briefcase-outline" label="Worked" value={formatMinutes(entry.worked_minutes)} />
        <Stat icon="cafe-outline" label="Break" value={formatMinutes(entry.break_minutes)} />
      </View>

      {hasChips ? (
        <View style={styles.chips}>
          {entry.is_late === true ? <Badge label="Late" tone="danger" /> : null}
          {entry.overtime_minutes > 0 ? (
            <Badge label={`Overtime ${formatMinutes(entry.overtime_minutes)}`} tone="success" />
          ) : null}
          {entry.break_shortfall_minutes > 0 ? (
            <Badge
              label={`Break short ${formatMinutes(entry.break_shortfall_minutes)}`}
              tone="warning"
            />
          ) : null}
        </View>
      ) : null}

      {note ? (
        <View style={styles.note}>
          <Ionicons name="create-outline" size={14} color={colors.info} style={styles.noteIcon} />
          <Text style={styles.noteText}>{note}</Text>
        </View>
      ) : null}
    </View>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: 'briefcase-outline' | 'cafe-outline';
  label: string;
  value: string;
}) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label} ${value}`}>
      <Ionicons name={icon} size={14} color={colors.textMuted} />
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { gap: spacing.sm },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.md },
  times: { flex: 1, gap: spacing.xxs },
  date: { fontSize: fontSize.xs, fontWeight: fontWeight.semibold, color: colors.textMuted },
  range: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  stats: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.lg },
  stat: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  statLabel: { fontSize: fontSize.sm, color: colors.textMuted },
  statValue: {
    fontSize: fontSize.sm,
    fontWeight: fontWeight.semibold,
    color: colors.gray800,
    fontVariant: ['tabular-nums'],
  },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs },
  note: {
    flexDirection: 'row',
    gap: spacing.xs,
    padding: spacing.sm,
    borderRadius: radius.sm,
    backgroundColor: colors.infoSoft,
  },
  noteIcon: { marginTop: 2 },
  noteText: { flex: 1, fontSize: fontSize.sm, color: colors.gray800, lineHeight: 20 },
});
