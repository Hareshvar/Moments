import { router, type Href } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';

type PageHeaderProps = {
  title: string;
  subtitle?: string;
  /** Shows the glass back button. Goes back, or to `fallback` when there's nothing to go back to. */
  back?: boolean;
  fallback?: Href;
  /** Right-hand action, e.g. a glass icon button. */
  right?: ReactNode;
};

/** Large title with an optional glass back button and right action, for pushed screens. */
export function PageHeader({ title, subtitle, back, fallback = '/chats', right }: PageHeaderProps) {
  return (
    <View className="gap-md pb-sm pt-md">
      {back ? (
        <Button
          variant="icon"
          icon="arrow-back-ios-new"
          iconSize={22}
          accessibilityLabel="Back"
          onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
          className="self-start"
        />
      ) : null}
      <View className="flex-row items-center justify-between gap-md">
        <View className="flex-1 gap-xs">
          <Text
            variant="large-title"
            tone="none"
            accessibilityRole="header"
            className="text-light-on-background dark:text-dark-on-background"
          >
            {title}
          </Text>
          {subtitle ? <Text tone="muted">{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    </View>
  );
}
