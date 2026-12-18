import type { ComponentProps, ReactNode } from 'react';
import { ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, spacing } from '@/theme';
import { EmptyState } from './EmptyState';

interface PlaceholderScreenProps {
  title: string;
  icon: ComponentProps<typeof Ionicons>['name'];
  message: string;
  children?: ReactNode;
}

/** Temporary screen for tabs that are built in a later step. */
export function PlaceholderScreen({ title, icon, message, children }: PlaceholderScreenProps) {
  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title} accessibilityRole="header">
          {title}
        </Text>
        <EmptyState icon={icon} title="Coming soon" message={message} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.xl, gap: spacing.lg },
  title: { fontSize: fontSize.xxl, fontWeight: fontWeight.bold, color: colors.text },
});
