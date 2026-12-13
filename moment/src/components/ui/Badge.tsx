import { View } from 'react-native';

import { Text } from './Text';

export type BadgeProps =
  | {
      /** Lilac pill: "new" for 1, "+N" for more, capped at "+9". */
      variant: 'count';
      count: number;
      className?: string;
    }
  | {
      /** Lilac unread dot. Always pair it with bold text so colour isn't the only signal. */
      variant: 'dot';
      className?: string;
    };

/** "new", "+4", "+9". Returns null for 0. */
export function badgeLabel(count: number): string | null {
  if (count <= 0) return null;
  if (count === 1) return 'new';
  return `+${Math.min(count, 9)}`;
}

export function Badge(props: BadgeProps) {
  if (props.variant === 'dot') {
    return (
      <View
        accessible
        accessibilityLabel="Unread moment"
        className={[
          'h-2.5 w-2.5 shrink-0 rounded-full bg-light-accent dark:bg-dark-accent',
          props.className,
        ]
          .filter(Boolean)
          .join(' ')}
      />
    );
  }

  const label = badgeLabel(props.count);
  if (!label) return null;

  return (
    <View
      accessible
      accessibilityLabel={props.count === 1 ? '1 new moment' : `${props.count} new moments`}
      className={[
        'self-start rounded-pill bg-light-accent px-sm py-xs shadow-sm dark:bg-dark-accent',
        props.className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <Text variant="label-sm" tone="on-accent">
        {label}
      </Text>
    </View>
  );
}
