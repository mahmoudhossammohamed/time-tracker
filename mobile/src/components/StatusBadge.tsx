import type { StyleProp, ViewStyle } from 'react-native';
import type { EntryStatus } from '@/types/api';
import { Badge, type BadgeTone } from './Badge';

const config: Record<EntryStatus, { label: string; tone: BadgeTone }> = {
  pending: { label: 'Pending', tone: 'warning' },
  approved: { label: 'Approved', tone: 'success' },
  corrected: { label: 'Corrected', tone: 'info' },
};

export function StatusBadge({ status, style }: { status: EntryStatus; style?: StyleProp<ViewStyle> }) {
  const c = config[status] ?? { label: status, tone: 'neutral' as const };
  return <Badge label={c.label} tone={c.tone} style={style} />;
}
