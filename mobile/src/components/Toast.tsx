import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Animated, Platform, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { colors, fontSize, fontWeight, radius, shadow, spacing } from '@/theme';

type ToastTone = 'info' | 'success' | 'warning' | 'danger';

interface ToastState {
  id: number;
  message: string;
  tone: ToastTone;
}

interface ToastContextValue {
  show: (message: string, tone?: ToastTone) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const DURATION_MS = 3000;
const useNative = Platform.OS !== 'web';

const toneStyle: Record<ToastTone, { bg: string; icon: 'information-circle' | 'checkmark-circle' | 'warning' | 'alert-circle' }> = {
  info: { bg: colors.gray800, icon: 'information-circle' },
  success: { bg: colors.successDark, icon: 'checkmark-circle' },
  warning: { bg: colors.warningDark, icon: 'warning' },
  danger: { bg: colors.dangerDark, icon: 'alert-circle' },
};

/** Lightweight toast shown at the top of the screen for a few seconds. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [toast, setToast] = useState<ToastState | null>(null);
  const [anim] = useState(() => new Animated.Value(0));
  const nextId = useRef(0);

  const show = useCallback((message: string, tone: ToastTone = 'info') => {
    nextId.current += 1;
    setToast({ id: nextId.current, message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    anim.setValue(0);
    Animated.timing(anim, { toValue: 1, duration: 200, useNativeDriver: useNative }).start();
    const timer = setTimeout(() => {
      Animated.timing(anim, { toValue: 0, duration: 200, useNativeDriver: useNative }).start(
        ({ finished }) => {
          if (finished) setToast((t) => (t?.id === toast.id ? null : t));
        },
      );
    }, DURATION_MS);
    return () => clearTimeout(timer);
  }, [toast, anim]);

  const t = toast ? toneStyle[toast.tone] : null;

  return (
    <ToastContext.Provider value={{ show }}>
      {children}
      {toast && t ? (
        <Animated.View
          pointerEvents="none"
          accessibilityLiveRegion="polite"
          accessibilityRole="alert"
          style={[
            styles.toast,
            {
              top: insets.top + spacing.sm,
              backgroundColor: t.bg,
              opacity: anim,
              transform: [
                { translateY: anim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) },
              ],
            },
          ]}
        >
          <View style={styles.row}>
            <Ionicons name={t.icon} size={20} color={colors.white} />
            <Text style={styles.text}>{toast.message}</Text>
          </View>
        </Animated.View>
      ) : null}
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast must be used inside ToastProvider');
  return ctx;
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: spacing.lg,
    right: spacing.lg,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    ...shadow,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  text: { flex: 1, color: colors.white, fontSize: fontSize.sm, fontWeight: fontWeight.medium },
});
