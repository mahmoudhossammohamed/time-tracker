import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

/** Full screen loading view shown while the stored session is restored. */
export function SplashView() {
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      <View style={styles.logo}>
        <Ionicons name="time" size={40} color={colors.white} />
      </View>
      <Text style={styles.name}>Time Tracker</Text>
      <ActivityIndicator color={colors.primary} style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
  },
  logo: {
    width: 80,
    height: 80,
    borderRadius: radius.xl,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  name: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.text },
  spinner: { marginTop: spacing.lg },
});
