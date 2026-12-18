import { StyleSheet, View } from 'react-native';
import { Card } from './Card';
import { Skeleton } from './Skeleton';
import { spacing } from '@/theme';

/** Placeholder for a list of cards grouped under day headers. */
export function ListSkeleton({ groups = 3 }: { groups?: number }) {
  return (
    <View style={styles.container} accessibilityLabel="Loading">
      {Array.from({ length: groups }, (_, i) => (
        <View key={i} style={styles.group}>
          <Skeleton width="35%" height={16} />
          <Card>
            <Skeleton width="55%" height={20} />
            <Skeleton width="80%" height={14} />
            <Skeleton width="40%" height={14} />
          </Card>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: spacing.xl },
  group: { gap: spacing.md },
});
