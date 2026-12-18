import { useEffect, useState } from 'react';
import { Alert, Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import Constants from 'expo-constants';
import Ionicons from '@expo/vector-icons/Ionicons';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/auth/AuthProvider';
import { Badge } from '@/components/Badge';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { ErrorBanner } from '@/components/ErrorBanner';
import { ErrorState } from '@/components/ErrorState';
import { ScreenHeader } from '@/components/ScreenHeader';
import { Skeleton } from '@/components/Skeleton';
import { usePullToRefresh } from '@/hooks/usePullToRefresh';
import { api, errorMessage } from '@/lib/api';
import type { User } from '@/types/api';
import { colors, fontSize, fontWeight, layout, radius, spacing } from '@/theme';

const AVATAR_SIZE = 88;

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : (parts[0] ?? '?').slice(0, 2);
  return letters.toUpperCase();
}

function roleLabel(role: string | undefined): string {
  if (!role) return 'Employee';
  return role.charAt(0).toUpperCase() + role.slice(1);
}

/** Asks before logging out. Alert.alert has no buttons on web, so web uses window.confirm. */
function confirmLogout(onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (window.confirm('Log out of Time Tracker?')) onConfirm();
    return;
  }
  Alert.alert('Log out', 'Log out of Time Tracker?', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Log out', style: 'destructive', onPress: onConfirm },
  ]);
}

export default function ProfileScreen() {
  const { logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);
  const query = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: () => api<User>('GET', '/auth/me'),
  });
  const { refreshing, onRefresh } = usePullToRefresh(query.refetch);
  const me = query.data;

  const onLogout = () =>
    confirmLogout(() => {
      setLoggingOut(true);
      void logout();
    });

  let body;
  if (query.isPending) {
    body = <ProfileSkeleton />;
  } else if (!me) {
    body = (
      <ErrorState
        title="Could not load your profile"
        message={errorMessage(query.error)}
        onRetry={() => query.refetch()}
        retrying={query.isFetching}
      />
    );
  } else {
    const target = Number(me.weekly_target_hours);
    body = (
      <>
        {query.isError ? (
          <ErrorBanner
            title="Could not refresh"
            message={`${errorMessage(query.error)} Pull down to try again.`}
          />
        ) : null}
        <Card style={styles.identity}>
          <Avatar name={me.name} url={me.avatar_url ?? null} />
          <View style={styles.names}>
            <Text style={styles.name} accessibilityRole="header">
              {me.name}
            </Text>
            {me.email ? <Text style={styles.email}>{me.email}</Text> : null}
          </View>
          <Badge label={roleLabel(me.role)} tone={me.role === 'admin' ? 'primary' : 'neutral'} />
        </Card>
        <Card>
          <View
            style={styles.detail}
            accessible
            accessibilityLabel={`Weekly target ${Number.isFinite(target) ? `${target} hours` : 'not set'}`}
          >
            <Ionicons name="flag-outline" size={20} color={colors.primary} />
            <Text style={styles.detailLabel}>Weekly target</Text>
            <Text style={styles.detailValue}>
              {Number.isFinite(target) ? `${target} h` : '—'}
            </Text>
          </View>
        </Card>
      </>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        <ScreenHeader title="Profile" />
        {body}
        <Button
          title="Log out"
          variant="secondary"
          icon="log-out-outline"
          onPress={onLogout}
          loading={loggingOut}
          fullWidth
        />
        <View style={styles.spacer} />
        <Text style={styles.about}>
          Time Tracker v{Constants.expoConfig?.version ?? '1.0.0'}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

function Avatar({ name, url }: { name: string; url: string | null }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);
  return (
    <View style={styles.avatar} accessibilityLabel={`Avatar of ${name}`} accessible>
      {url && !failed ? (
        <Image
          source={{ uri: url }}
          style={styles.avatarImage}
          contentFit="cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <Text style={styles.initials}>{initials(name)}</Text>
      )}
    </View>
  );
}

function ProfileSkeleton() {
  return (
    <View style={styles.skeleton} accessibilityLabel="Loading profile">
      <Card style={styles.identity}>
        <Skeleton width={AVATAR_SIZE} height={AVATAR_SIZE} radius={AVATAR_SIZE / 2} />
        <Skeleton width="50%" height={22} />
        <Skeleton width="65%" height={16} />
        <Skeleton width={80} height={22} radius={radius.full} />
      </Card>
      <Card>
        <Skeleton width="70%" height={20} />
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  content: {
    flexGrow: 1,
    gap: spacing.lg,
    padding: layout.screenPadding,
    paddingBottom: spacing.xl,
    width: '100%',
    maxWidth: layout.maxContentWidth,
    alignSelf: 'center',
  },
  skeleton: { gap: spacing.lg },
  identity: { alignItems: 'center', gap: spacing.md, paddingVertical: spacing.xl },
  avatar: {
    width: AVATAR_SIZE,
    height: AVATAR_SIZE,
    borderRadius: AVATAR_SIZE / 2,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: '100%', height: '100%' },
  initials: { fontSize: 32, fontWeight: fontWeight.bold, color: colors.primary },
  names: { alignItems: 'center', gap: spacing.xxs },
  name: { fontSize: fontSize.xl, fontWeight: fontWeight.bold, color: colors.text, textAlign: 'center' },
  email: { fontSize: fontSize.md, color: colors.textMuted, textAlign: 'center' },
  detail: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  detailLabel: { flex: 1, fontSize: fontSize.md, color: colors.gray800 },
  detailValue: {
    fontSize: fontSize.lg,
    fontWeight: fontWeight.semibold,
    color: colors.text,
    fontVariant: ['tabular-nums'],
  },
  spacer: { flex: 1 },
  about: { fontSize: fontSize.xs, color: colors.textMuted, textAlign: 'center' },
});
