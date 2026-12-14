import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Avatar, Card, Glass, Text } from '@/components/ui';

import { personName, type Person } from './api';

type PersonRowProps = {
  person: Person;
  /** Buttons or status on the right ("Add", "Requested", "Accept"…). */
  trailing?: ReactNode;
  /** Makes the whole row tappable, e.g. to open the chat with a connection. */
  onPress?: () => void;
  accessibilityHint?: string;
};

/** Glass card with avatar, name and @username. Used by search, requests and invites. */
export function PersonRow({ person, trailing, onPress, accessibilityHint }: PersonRowProps) {
  const name = personName(person);
  const body = (
    <>
      <Avatar name={name} size={52} />
      <View className="min-w-0 flex-1">
        <Text variant="headline" numberOfLines={1}>
          {name}
        </Text>
        {person.displayName ? (
          <Text variant="footnote" tone="muted" numberOfLines={1}>
            @{person.username}
          </Text>
        ) : null}
      </View>
      {trailing ? <View className="shrink-0 flex-row items-center gap-xs">{trailing}</View> : null}
    </>
  );

  if (onPress) {
    return (
      <Card
        variant="interactive"
        onPress={onPress}
        accessibilityLabel={name}
        accessibilityHint={accessibilityHint}
      >
        {body}
      </Card>
    );
  }

  return (
    <View className="rounded-card shadow-sm">
      <Glass className="min-h-[76px] flex-row items-center gap-md rounded-card p-md">{body}</Glass>
    </View>
  );
}

/** Quiet status pill for rows: "Requested", "connected". Not a button. */
export function StatusPill({ label }: { label: string }) {
  return (
    <View className="min-h-[36px] justify-center rounded-pill bg-light-surface-container px-lg dark:bg-dark-surface-container">
      <Text variant="footnote" weight={600} tone="muted">
        {label}
      </Text>
    </View>
  );
}
