import type { StyleProp, ViewStyle } from 'react-native';
import { Banner } from './Banner';

interface ErrorBannerProps {
  message: string | null | undefined;
  title?: string;
  onDismiss?: () => void;
  style?: StyleProp<ViewStyle>;
}

/** Red banner for API and form errors. Renders nothing when there is no message. */
export function ErrorBanner({ message, title, onDismiss, style }: ErrorBannerProps) {
  if (!message) return null;
  return <Banner tone="danger" title={title} message={message} onDismiss={onDismiss} style={style} />;
}
