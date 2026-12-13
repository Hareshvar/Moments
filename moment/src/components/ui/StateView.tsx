import { ActivityIndicator, View } from 'react-native';

import { usePalette } from '@/theme/use-scheme';

import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { Text } from './Text';

export type StateKind = 'loading' | 'empty' | 'error' | 'offline';

export type StateViewProps = {
  kind: StateKind;
  /** Short title. Defaults per kind; empty states should always pass their own. */
  title?: string;
  /** One lowercase line, in Moment's voice. */
  message?: string;
  /** Optional action, e.g. "Try again" or "Find your person". */
  action?: { label: string; onPress: () => void };
  /** Overrides the icon for empty states. */
  icon?: IconName;
};

const defaults: Record<StateKind, { icon: IconName; title?: string; message?: string }> = {
  loading: { icon: 'hourglass-empty' },
  empty: { icon: 'photo-camera', title: 'nothing here yet' },
  error: {
    icon: 'error-outline',
    title: 'something went wrong',
    message: "that didn't work. give it another go",
  },
  offline: {
    icon: 'wifi-off',
    title: "you're offline",
    message: "we'll catch up when you're back online",
  },
};

/** Loading, empty, error and offline states. Every screen uses this instead of a blank or raw error. */
export function StateView({ kind, title, message, action, icon }: StateViewProps) {
  const palette = usePalette();
  const d = defaults[kind];

  if (kind === 'loading') {
    return (
      <View
        className="flex-1 items-center justify-center gap-md p-xl"
        accessibilityRole="progressbar"
        accessibilityLabel={title ?? 'Loading'}
      >
        <ActivityIndicator size="large" color={palette.primary} />
        {title ? (
          <Text variant="footnote" tone="muted">
            {title}
          </Text>
        ) : null}
      </View>
    );
  }

  const iconColor = kind === 'error' ? palette.error : palette.onSurfaceMuted;

  return (
    <View
      className="flex-1 items-center justify-center gap-md p-xl"
      accessibilityLiveRegion={kind === 'error' ? 'assertive' : 'polite'}
    >
      <View className="mb-sm h-16 w-16 items-center justify-center rounded-full bg-light-surface-container dark:bg-dark-surface-container">
        <Icon name={icon ?? d.icon} size={30} color={iconColor} />
      </View>
      <Text variant="headline" className="text-center" accessibilityRole="header">
        {title ?? d.title}
      </Text>
      {(message ?? d.message) ? (
        <Text variant="body" tone="muted" className="max-w-[280px] text-center">
          {message ?? d.message}
        </Text>
      ) : null}
      {action ? (
        <View className="mt-sm">
          <Button label={action.label} onPress={action.onPress} />
        </View>
      ) : null}
    </View>
  );
}
