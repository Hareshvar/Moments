import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { View } from 'react-native';

import { Button, Text } from '@/components/ui';

type AuthHeaderProps = {
  title: string;
  subtitle?: ReactNode;
  /** Label for the glass back button, word for word from Stitch ("Back to welcome"). */
  backLabel?: string;
  onBack?: () => void;
};

/** Glass back button, large title and muted subtitle, as on the Stitch sign-in panels. */
export function AuthHeader({ title, subtitle, backLabel, onBack }: AuthHeaderProps) {
  return (
    <View className="gap-xl">
      {backLabel ? (
        <Button
          variant="icon"
          icon="arrow-back-ios-new"
          iconSize={22}
          accessibilityLabel={backLabel}
          onPress={
            onBack ?? (() => (router.canGoBack() ? router.back() : router.replace('/welcome')))
          }
          className="self-start"
        />
      ) : null}
      <View className="gap-xs">
        <Text
          variant="large-title"
          tone="none"
          accessibilityRole="header"
          className="text-light-on-background dark:text-dark-on-background"
        >
          {title}
        </Text>
        {subtitle ? (
          typeof subtitle === 'string' ? (
            <Text tone="muted">{subtitle}</Text>
          ) : (
            subtitle
          )
        ) : null}
      </View>
    </View>
  );
}
