import { StyleSheet, View } from 'react-native';
import { Card } from '@/components/Card';
import { Skeleton } from '@/components/Skeleton';
import { radius, spacing } from '@/theme';

export function ClockSkeleton() {
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      <View style={styles.header}>
        <Skeleton width="60%" height={24} />
        <Skeleton width="45%" height={14} />
      </View>
      <View style={styles.hero}>
        <Skeleton width={256} height={256} radius={radius.full} />
      </View>
      <Card>
        <Skeleton width="40%" height={18} />
        <Skeleton height={44} />
      </Card>
      <Card>
        <Skeleton width="35%" height={18} />
        <Skeleton width="80%" height={14} />
        <Skeleton width="70%" height={14} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.lg },
  header: { gap: spacing.sm },
  hero: { alignItems: 'center', paddingVertical: spacing.lg },
});
