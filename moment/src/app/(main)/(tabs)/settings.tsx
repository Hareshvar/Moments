import { useMutation, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTabBarClearance } from '@/components/TabBar';
import { Avatar, Button, Glass, Icon, PressableScale, Text } from '@/components/ui';
import { setHideFromSearch, signOut } from '@/features/auth/api';
import { profileQueryKey, useAuth } from '@/features/auth/AuthProvider';
import { chatTitle, useChats, useSetChatPrivacy } from '@/features/chats/api';
import { personName } from '@/features/connections/api';
import { hasPendingSends } from '@/features/messages/outbox';
import { confirmAsync } from '@/lib/confirm';
import { isNetworkError } from '@/lib/errors';
import { devKitEnabled } from '@/lib/flags';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

/**
 * Profile tab. No Stitch screen yet: an iOS grouped list after `Moment_Design.md` 5.8.
 * Profile, privacy mode per chat, reply layout (locked until Phase 7), search
 * visibility and sign out. Phase 5 adds the widget section. The username has no edit
 * option in P0 (USER-10).
 */
export default function Settings() {
  const { session, profile } = useAuth();
  const queryClient = useQueryClient();
  const insets = useSafeAreaInsets();
  const clearance = useTabBarClearance();
  const palette = usePalette();
  const userId = session?.user.id;

  const chats = useChats(userId);
  const privacy = useSetChatPrivacy(userId);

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

        <Section
          title="Privacy mode"
          footer={
            privacy.isError
              ? isNetworkError(privacy.error)
                ? "you're offline. try again in a moment"
                : "couldn't save that. try again"
              : 'their photos stay frosted until you scratch them. only changes your screen'
          }
          footerTone={privacy.isError ? 'error' : 'muted'}
        >
          {chats.data && chats.data.length > 0 ? (
            chats.data.map((chat, i) => {
              const title = chatTitle(chat);
              return (
                <View key={chat.id}>
                  {i > 0 ? <Divider /> : null}
                  <Row label={`blur photos from ${title}`}>
                    <Switch
                      value={chat.myPrivacy}
                      onValueChange={(on) => privacy.mutate({ chatId: chat.id, on })}
                      trackColor={{ true: palette.success }}
                      accessibilityLabel={`Privacy mode for ${title}`}
                    />
                  </Row>
                </View>
              );
            })
          ) : (
            <Row
              label={chats.isPending ? 'loading...' : 'connect with someone to use privacy mode'}
              tone="muted"
            />
          )}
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
          title="Search"
          footer={
            hide.isError
              ? isNetworkError(hide.error)
                ? "you're offline. try again in a moment"
                : "couldn't save that. try again"
              : 'people can still connect with your invite link'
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

        <Section title="Account">
          <PressableScale
            scaleTo={0.99}
            onPress={() => void confirmSignOut()}
            accessibilityRole="button"
            accessibilityLabel="Sign out"
          >
            <Row label="Sign out" tone="error">
              <Icon name="logout" size={20} color={palette.error} />
            </Row>
          </PressableScale>
        </Section>

        {devKitEnabled ? (
          <Button variant="text" label="Open UI kit" onPress={() => router.push('/dev/kit')} />
        ) : null}
      </View>
    </ScrollView>
  );
}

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

function Section({
  title,
  footer,
  footerTone = 'muted',
  children,
}: {
  title: string;
  footer?: string;
  footerTone?: 'muted' | 'error';
  children: ReactNode;
}) {
  return (
    <View className="gap-sm">
      <Text variant="footnote" weight={600} tone="muted" className="px-lg uppercase">
        {title}
      </Text>
      <View className="rounded-card shadow-sm">
        <Glass className="rounded-card">{children}</Glass>
      </View>
      {footer ? (
        <Text
          variant="footnote"
          tone={footerTone}
          className="px-lg"
          accessibilityLiveRegion={footerTone === 'error' ? 'polite' : undefined}
        >
          {footer}
        </Text>
      ) : null}
    </View>
  );
}

function Divider() {
  return <View className="ml-lg h-px bg-light-surface-container dark:bg-dark-surface-container" />;
}

function Row({
  label,
  tone = 'default',
  children,
}: {
  label: string;
  tone?: 'default' | 'error' | 'muted';
  children?: ReactNode;
}) {
  return (
    <View className="min-h-[52px] flex-row items-center justify-between gap-md px-lg py-sm">
      <Text tone={tone} className="flex-1">
        {label}
      </Text>
      {children}
    </View>
  );
}
