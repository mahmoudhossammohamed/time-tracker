import { StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { Badge } from '@/components/Badge';
import { Card } from '@/components/Card';
import { formatTime, isLate } from '@/lib/time';
import type { Shift } from '@/types/api';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface TodayPlanCardProps {
  shift: Shift | null;
  /** Number of other shifts planned today besides `shift`. */
  otherShifts: number;
  clockIn: string | null;
  /** True when clockIn belongs to an entry linked to `shift`. */
  linkedToShift: boolean;
}

export function TodayPlanCard({ shift, otherShifts, clockIn, linkedToShift }: TodayPlanCardProps) {
  const late = !!(shift && clockIn && linkedToShift && isLate(clockIn, shift.planned_start));
  const onTime = !!(shift && clockIn && linkedToShift && !late);

  return (
    <Card
      title="Today's plan"
      right={
        late ? <Badge label="Late" tone="danger" /> : onTime ? <Badge label="On time" tone="success" /> : null
      }
    >
      {shift ? (
        <View style={styles.row}>
          <View style={styles.col}>
            <Text style={styles.caption}>Planned shift</Text>
            <Text style={styles.value}>
              {formatTime(shift.planned_start)} – {formatTime(shift.planned_end)}
            </Text>
            <View style={styles.location}>
              <Ionicons name="location-outline" size={14} color={colors.textMuted} />
              <Text style={styles.locationText} numberOfLines={1}>
                {shift.location}
              </Text>
            </View>
          </View>
          <View style={styles.divider} />
          <View style={styles.col}>
            <Text style={styles.caption}>Clocked in</Text>
            <Text style={[styles.value, late && styles.lateValue]}>
              {clockIn ? formatTime(clockIn) : '—'}
            </Text>
            <Text style={styles.locationText}>
              {clockIn ? (late ? 'After the 5 min grace' : ' ') : 'Not yet'}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.empty}>
          <View style={styles.emptyIcon}>
            <Ionicons name="calendar-clear-outline" size={22} color={colors.primary} />
          </View>
          <View style={styles.emptyBody}>
            <Text style={styles.emptyTitle}>No shift planned for today</Text>
            <Text style={styles.emptyText}>
              {clockIn
                ? `Clocked in at ${formatTime(clockIn)}.`
                : 'You can still clock in; the entry will not be linked to a shift.'}
            </Text>
          </View>
        </View>
      )}
      {otherShifts > 0 ? (
        <Text style={styles.more}>
          +{otherShifts} more {otherShifts === 1 ? 'shift' : 'shifts'} today
        </Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'stretch', gap: spacing.lg },
  col: { flex: 1, gap: spacing.xs },
  divider: { width: 1, backgroundColor: colors.border },
  caption: { fontSize: fontSize.xs, color: colors.textMuted, fontWeight: fontWeight.medium },
  value: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  lateValue: { color: colors.danger },
  location: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  locationText: { flexShrink: 1, fontSize: fontSize.sm, color: colors.textMuted },
  empty: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  emptyIcon: {
    width: 44,
    height: 44,
    borderRadius: radius.full,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyBody: { flex: 1, gap: spacing.xxs },
  emptyTitle: { fontSize: fontSize.md, fontWeight: fontWeight.semibold, color: colors.text },
  emptyText: { fontSize: fontSize.sm, color: colors.textMuted, lineHeight: 20 },
  more: { fontSize: fontSize.sm, color: colors.primary, fontWeight: fontWeight.medium },
});
