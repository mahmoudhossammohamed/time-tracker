import { StyleSheet, Text, View } from 'react-native';
import { Banner } from '@/components/Banner';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { StatusBadge } from '@/components/StatusBadge';
import { formatMinutes, formatTime } from '@/lib/time';
import type { ClockOutResponse } from '@/types/api';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface ClockOutSummaryCardProps {
  result: ClockOutResponse;
  onDismiss: () => void;
}

export function ClockOutSummaryCard({ result, onDismiss }: ClockOutSummaryCardProps) {
  const { summary } = result;
  return (
    <Card title="Clocked out" right={<StatusBadge status={result.status} />}>
      <Text style={styles.range}>
        {formatTime(result.clock_in)} – {result.clock_out ? formatTime(result.clock_out) : '—'}
      </Text>
      <View style={styles.stats}>
        <Stat label="Worked" value={formatMinutes(summary.worked_minutes)} color={colors.primary} />
        <Stat label="Break" value={formatMinutes(summary.break_minutes)} color={colors.warningDark} />
        <Stat
          label="Overtime"
          value={formatMinutes(summary.overtime_minutes)}
          color={summary.overtime_minutes > 0 ? colors.successDark : colors.gray700}
        />
      </View>
      {result.break_warning ? (
        <Banner
          tone="warning"
          title={result.break_warning}
          message={`${summary.break_shortfall_minutes} min of the required ${summary.required_break_minutes} minute break was not taken.`}
        />
      ) : null}
      <Button title="Done" variant="ghost" onPress={onDismiss} />
    </Card>
  );
}

function Stat({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <View style={styles.stat}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  range: { fontSize: fontSize.sm, color: colors.textMuted, fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    alignItems: 'center',
    gap: spacing.xxs,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: colors.gray50,
  },
  statValue: { fontSize: fontSize.lg, fontWeight: fontWeight.bold, fontVariant: ['tabular-nums'] },
  statLabel: { fontSize: fontSize.xs, color: colors.textMuted },
});
