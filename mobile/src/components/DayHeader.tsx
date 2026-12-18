import { StyleSheet, Text, View } from 'react-native';
import { formatDayKey, relativeDayLabel } from '@/lib/time';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

interface DayHeaderProps {
  dayKey: string;
  todayKey: string;
  /** Optional text on the right, for example a total. */
  right?: string;
}

/** Section header for lists grouped by Cairo day. Opaque so it can stick to the top. */
export function DayHeader({ dayKey, todayKey, right }: DayHeaderProps) {
  const label = relativeDayLabel(dayKey, todayKey);
  const isRelative = label !== formatDayKey(dayKey);
  const isToday = dayKey === todayKey;
  return (
    <View style={styles.header} accessibilityRole="header">
      <Text style={[styles.label, isToday && styles.today]}>{label}</Text>
      {isRelative ? <Text style={styles.date}>{formatDayKey(dayKey)}</Text> : null}
      <View style={styles.spacer} />
      {right ? <Text style={styles.right}>{right}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: spacing.sm,
    paddingTop: spacing.lg,
    paddingBottom: spacing.sm,
    backgroundColor: colors.background,
  },
  label: { fontSize: fontSize.md, fontWeight: fontWeight.bold, color: colors.text },
  today: { color: colors.primary },
  date: { fontSize: fontSize.sm, color: colors.textMuted },
  spacer: { flex: 1 },
  right: { fontSize: fontSize.sm, fontWeight: fontWeight.medium, color: colors.gray600 },
});
