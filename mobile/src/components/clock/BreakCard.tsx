import { StyleSheet, Text, View } from 'react-native';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { formatClock, formatMinutes, formatTime } from '@/lib/time';
import type { Break } from '@/types/api';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

interface BreakCardProps {
  runningBreak: Break | null;
  runningBreakMs: number;
  totalBreakMs: number;
  breakCount: number;
  onStart: () => void;
  onEnd: () => void;
  loading: boolean;
  disabled: boolean;
}

export function BreakCard({
  runningBreak,
  runningBreakMs,
  totalBreakMs,
  breakCount,
  onStart,
  onEnd,
  loading,
  disabled,
}: BreakCardProps) {
  const totalMinutes = Math.floor(totalBreakMs / 60_000);
  return (
    <Card
      title="Break"
      right={runningBreak ? <Badge label="On break" tone="warning" /> : null}
    >
      {runningBreak ? (
        <View style={styles.running}>
          <Text style={styles.timer} accessibilityLabel={`Break time ${formatClock(runningBreakMs)}`}>
            {formatClock(runningBreakMs)}
          </Text>
          <Text style={styles.muted}>Started at {formatTime(runningBreak.start_at)}</Text>
        </View>
      ) : (
        <Text style={styles.muted}>
          {breakCount === 0
            ? 'No break taken yet.'
            : `${formatMinutes(totalMinutes)} of break taken in ${breakCount} ${breakCount === 1 ? 'break' : 'breaks'}.`}
        </Text>
      )}
      {runningBreak ? (
        <Button
          title="End break"
          icon="play"
          variant="primary"
          onPress={onEnd}
          loading={loading}
          disabled={disabled}
          fullWidth
        />
      ) : (
        <Button
          title="Start break"
          icon="cafe-outline"
          variant="warning"
          onPress={onStart}
          loading={loading}
          disabled={disabled}
          fullWidth
        />
      )}
      {runningBreak && breakCount > 1 ? (
        <Text style={styles.muted}>Total break today: {formatMinutes(totalMinutes)}</Text>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  running: { alignItems: 'center', gap: spacing.xs },
  timer: {
    fontSize: fontSize.display,
    fontWeight: fontWeight.bold,
    color: colors.warningDark,
    fontVariant: ['tabular-nums'],
  },
  muted: { fontSize: fontSize.sm, color: colors.textMuted },
});
