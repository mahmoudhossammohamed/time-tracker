import { StyleSheet, Text, View } from 'react-native';
import { useAuth } from '@/auth/AuthProvider';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { PlaceholderScreen } from '@/components/PlaceholderScreen';
import { colors, fontSize, fontWeight, spacing } from '@/theme';

export default function ProfileScreen() {
  const { user, logout } = useAuth();
  return (
    <PlaceholderScreen
      title="Profile"
      icon="person-circle-outline"
      message="Your profile and avatar settings will appear here."
    >
      <Card>
        <View style={styles.info}>
          <Text style={styles.name}>{user?.name}</Text>
          {user?.email ? <Text style={styles.email}>{user.email}</Text> : null}
        </View>
        <Button title="Log out" icon="log-out-outline" variant="secondary" onPress={logout} fullWidth />
      </Card>
    </PlaceholderScreen>
  );
}

const styles = StyleSheet.create({
  info: { gap: spacing.xxs },
  name: { fontSize: fontSize.lg, fontWeight: fontWeight.semibold, color: colors.text },
  email: { fontSize: fontSize.sm, color: colors.textMuted },
});
