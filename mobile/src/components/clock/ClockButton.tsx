import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { formatClock } from '@/lib/time';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

interface ClockButtonProps {
  clockedIn: boolean;
  /** Working time so far (span minus breaks), only used while clocked in. */
  workedMs: number;
  onBreak: boolean;
  onPress: () => void;
  loading: boolean;
  disabled: boolean;
}

const SIZE = 220;
const RING = 18;

export function ClockButton({
  clockedIn,
  workedMs,
  onBreak,
  onPress,
  loading,
  disabled,
}: ClockButtonProps) {
  const main = clockedIn ? colors.danger : colors.success;
  const pressedColor = clockedIn ? colors.dangerDark : colors.successDark;
  const soft = clockedIn ? colors.dangerSoft : colors.successSoft;
  const label = clockedIn ? 'Clock out' : 'Clock in';

  return (
    <View style={[styles.ring, { backgroundColor: soft }]}>
      <Pressable
        onPress={onPress}
        disabled={disabled || loading}
        accessibilityRole="button"
        accessibilityLabel={clockedIn ? `Clock out, worked ${formatClock(workedMs)}` : 'Clock in'}
        accessibilityHint={
          clockedIn ? 'Ends your working time for today' : 'Starts your working time'
        }
        accessibilityState={{ disabled: disabled || loading, busy: loading }}
        style={({ pressed }) => [
          styles.button,
          { backgroundColor: pressed ? pressedColor : main },
          pressed && styles.pressed,
          (disabled || loading) && styles.inactive,
        ]}
      >
        {loading ? (
          <ActivityIndicator size="large" color={colors.white} />
        ) : clockedIn ? (
          <>
            <Text style={styles.caption}>{onBreak ? 'ON BREAK' : 'WORKING'}</Text>
            <Text style={styles.timer}>{formatClock(workedMs)}</Text>
            <View style={styles.pill}>
              <Ionicons name="stop" size={14} color={colors.danger} />
              <Text style={[styles.pillText, { color: colors.danger }]}>{label}</Text>
            </View>
          </>
        ) : (
          <>
            <Ionicons name="finger-print" size={56} color={colors.white} />
            <Text style={styles.label}>{label}</Text>
          </>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    width: SIZE + RING * 2,
    height: SIZE + RING * 2,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    alignSelf: 'center',
  },
  button: {
    width: SIZE,
    height: SIZE,
    borderRadius: radius.full,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  pressed: { transform: [{ scale: 0.97 }] },
  inactive: { opacity: 0.7 },
  label: { color: colors.white, fontSize: fontSize.xl, fontWeight: fontWeight.bold },
  caption: {
    color: colors.white,
    opacity: 0.85,
    fontSize: fontSize.xs,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.5,
  },
  timer: {
    color: colors.white,
    fontSize: 36,
    fontWeight: fontWeight.bold,
    fontVariant: ['tabular-nums'],
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.white,
    borderRadius: radius.full,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    marginTop: spacing.xs,
  },
  pillText: { fontSize: fontSize.sm, fontWeight: fontWeight.bold },
});
