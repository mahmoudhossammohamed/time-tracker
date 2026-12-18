import type { ComponentProps, ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, radius, spacing } from '@/theme';

export type BannerTone = 'danger' | 'warning' | 'success' | 'info';

const tones: Record<
  BannerTone,
  { bg: string; border: string; fg: string; icon: ComponentProps<typeof Ionicons>['name'] }
> = {
  danger: { bg: colors.dangerSoft, border: colors.danger, fg: colors.dangerDark, icon: 'alert-circle' },
  warning: { bg: colors.warningSoft, border: colors.warning, fg: colors.warningDark, icon: 'warning' },
  success: { bg: colors.successSoft, border: colors.success, fg: colors.successDark, icon: 'checkmark-circle' },
  info: { bg: colors.infoSoft, border: colors.info, fg: colors.info, icon: 'information-circle' },
};

interface BannerProps {
  tone: BannerTone;
  title?: string;
  message: ReactNode;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}

export function Banner({ tone, title, message, onDismiss, style }: BannerProps) {
  const t = tones[tone];
  return (
    <View
      accessibilityRole={tone === 'danger' ? 'alert' : undefined}
      style={[styles.banner, { backgroundColor: t.bg, borderColor: t.border }, style]}
    >
      <Ionicons name={t.icon} size={20} color={t.fg} style={styles.icon} />
      <View style={styles.body}>
        {title ? <Text style={[styles.title, { color: t.fg }]}>{title}</Text> : null}
        <Text style={[styles.message, { color: t.fg }]}>{message}</Text>
      </View>
      {onDismiss ? (
        <Pressable
          onPress={onDismiss}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          style={({ pressed }) => pressed && styles.pressed}
        >
          <Ionicons name="close" size={18} color={t.fg} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
  },
  icon: { marginTop: 1 },
  body: { flex: 1, gap: spacing.xxs },
  title: { fontSize: fontSize.sm, fontWeight: fontWeight.semibold },
  message: { fontSize: fontSize.sm, lineHeight: 20 },
  pressed: { opacity: 0.5 },
});
