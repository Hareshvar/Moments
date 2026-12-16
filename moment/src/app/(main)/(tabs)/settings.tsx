import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { Linking, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionRow, Divider, Row, Section } from '@/components/SettingsList';
import { useTabBarClearance } from '@/components/TabBar';
import { Avatar, Button, Icon, Text } from '@/components/ui';
import { setHideFromSearch, signOut } from '@/features/auth/api';
import { profileQueryKey, useAuth } from '@/features/auth/AuthProvider';
import { personName } from '@/features/connections/api';
import { hasPendingSends } from '@/features/messages/outbox';
import { WidgetSection } from '@/features/widget/WidgetSection';
import { confirmAsync } from '@/lib/confirm';
import { isNetworkError } from '@/lib/errors';
import { devKitEnabled } from '@/lib/flags';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/**
 * Profile tab. No Stitch screen yet: an iOS grouped list after `Moment_Design.md` 5.8.
 * Profile, widget, search visibility, reply layout (locked until Phase 7) and sign out.
 * Privacy mode is per chat, so it lives in each chat (tap the name at the top). The
 * username has no edit option in P0 (USER-10).
 */
export default function Settings() {
  const { session, profile } = useAuth();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const palette = usePalette();
  const userId = session?.user.id;

  const hide = useMutation({
    mutationFn: (value: boolean) => setHideFromSearch(userId as string, value),
    onSuccess: (updated) => queryClient.setQueryData(profileQueryKey(userId), updated),
  });

  if (!profile) return null;
  const name = personName({ username: profile.username, displayName: profile.display_name });
  const hidden = hide.isPending
    ? (hide.variables ?? profile.hide_from_search)
    : profile.hide_from_search;

  return (
    <ScrollView
      className="flex-1 bg-light-background dark:bg-dark-background"
      contentContainerStyle={{ paddingTop: insets.top, paddingBottom: clearance }}
      keyboardShouldPersistTaps="handled"
    >
      <View
        className="w-full gap-xl self-center px-page-margin"
        style={{ maxWidth: maxContentWidth }}
      >
        <Text
          variant="large-title"
          tone="none"
          accessibilityRole="header"
          className="pt-md text-light-on-background dark:text-dark-on-background"
        >
          Profile
        </Text>

        <View className="items-center gap-sm">
          <Avatar name={name} size={88} />
          <Text variant="title-2">@{profile.username}</Text>
        </View>

        <WidgetSection />

        <Section
          title="Privacy"
          footer={
            hide.isError
              ? isNetworkError(hide.error)
                ? "you're offline. try again in a moment"
                : "couldn't save that. try again"
              : 'people can still connect with your invite link. to blur photos from someone, open your chat and tap their name at the top'
          }
          footerTone={hide.isError ? 'error' : 'muted'}
        >
          <Row label="hide me from search">
            <Switch
              value={hidden}
              onValueChange={(value) => hide.mutate(value)}
              disabled={hide.isPending}
              trackColor={{ true: palette.success }}
              accessibilityLabel="Hide me from search"
            />
          </Row>
        </Section>

        <Section title="Replies" footer="side by side is coming soon">
          {/* Locked to one at a time until Phase 7 (Implementation 4.5). */}
          <View
            accessible
            accessibilityLabel="Reply layout: one at a time. Side by side is coming soon"
          >
            <Row label="reply layout">
              <View className="flex-row items-center gap-xs">
                <Text tone="muted">one at a time</Text>
                <Icon name="lock-outline" size={16} color={palette.onSurfaceMuted} />
              </View>
            </Row>
          </View>
        </Section>

        <Section
          title="Account"
          // Deleting isn't built in P0 (AUTH-17).
          footer={
            SUPPORT_EMAIL
              ? 'to delete your account, email us from the address you sign in with'
              : 'to delete your account, email the Moment team from the address you sign in with'
          }
        >
          <ActionRow
            label="Sign out"
            tone="error"
            icon="logout"
            onPress={() => void confirmSignOut()}
          />
          {SUPPORT_EMAIL ? (
            <>
              <Divider />
              <ActionRow
                label="Email us to delete your account"
                icon="mail-outline"
                onPress={() =>
                  void Linking.openURL(
                    `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
                      `Delete my Moment account (@${profile.username})`,
                    )}`,
                  )
                }
              />
            </>
          ) : null}
        </Section>

        {devKitEnabled ? (
          <Button variant="text" label="Open UI kit" onPress={() => router.push('/dev/kit')} />
        ) : null}
      </View>
    </ScrollView>
  );
}

/** Optional address for account deletion requests (`EXPO_PUBLIC_SUPPORT_EMAIL`). */
const SUPPORT_EMAIL = process.env.EXPO_PUBLIC_SUPPORT_EMAIL?.trim() || null;

/** Asks first if a moment is still on its way, because signing out drops it (AUTH-15). */
async function confirmSignOut(): Promise<void> {
  if (hasPendingSends()) {
    const ok = await confirmAsync({
      title: 'a moment is still sending. sign out anyway?',
      confirmLabel: 'Sign out',
      cancelLabel: 'Stay',
      destructive: true,
    });
    if (!ok) return;
  }
  await signOut().catch(() => {});
}
