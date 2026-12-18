import { Platform, type ViewStyle } from 'react-native';

export const colors = {
  primary: '#4F46E5',
  primaryDark: '#4338CA',
  primarySoft: '#EEF2FF',

  success: '#16A34A',
  successDark: '#15803D',
  successSoft: '#DCFCE7',

  warning: '#D97706',
  warningDark: '#B45309',
  warningSoft: '#FEF3C7',

  danger: '#DC2626',
  dangerDark: '#B91C1C',
  dangerSoft: '#FEE2E2',

  info: '#2563EB',
  infoSoft: '#DBEAFE',

  gray50: '#F9FAFB',
  gray100: '#F3F4F6',
  gray200: '#E5E7EB',
  gray300: '#D1D5DB',
  gray400: '#9CA3AF',
  gray500: '#6B7280',
  gray600: '#4B5563',
  gray700: '#374151',
  gray800: '#1F2937',
  gray900: '#111827',

  white: '#FFFFFF',
  background: '#F5F6FA',
  surface: '#FFFFFF',
  border: '#E5E7EB',
  text: '#111827',
  textMuted: '#6B7280',
  textInverse: '#FFFFFF',
} as const;

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const radius = {
  sm: 6,
  md: 10,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const fontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  display: 40,
} as const;

export const fontWeight = {
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
} as const;

export const shadow: ViewStyle = Platform.select<ViewStyle>({
  web: { boxShadow: '0px 2px 8px rgba(17, 24, 39, 0.08)' },
  default: {
    shadowColor: '#111827',
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});

export const layout = {
  /** Horizontal and top padding of every screen. */
  screenPadding: spacing.lg,
  /** Content is centered and capped at this width on tablets and web. */
  maxContentWidth: 640,
} as const;

export const theme = { colors, spacing, radius, fontSize, fontWeight, shadow, layout };
