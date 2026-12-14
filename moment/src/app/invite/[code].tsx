import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useEffect, useState } from 'react';
import { Platform, View } from 'react-native';

import { Avatar, Button, Card, Screen, StateView, Text } from '@/components/ui';
import { personName, useInvitePreview, useRedeemInvite } from '@/features/connections/api';
import { ShareInviteButton } from '@/features/connections/ShareInviteButton';
import { databaseErrorCode, isNetworkError } from '@/lib/errors';

/** The Moment widget needs an iPhone; the web app works anywhere (CONN-15). */
function isOffIPhoneWeb(): boolean {
  if (Platform.OS !== 'web' || typeof navigator === 'undefined') return false;
  return !/iPhone|iPad|iPod/.test(navigator.userAgent);
}

/**
 * `/invite/{code}`: shows who invited you, and "Connect" redeems the code.
 * Signed-out visitors sign in first and come back here (CONN-14, via the auth gate).
 */
export default function Invite() {
  const { code } = useLocalSearchParams<{ code: string }>();
  const preview = useInvitePreview(code);
  const redeem = useRedeemInvite();
  const [failure, setFailure] = useState<'expired' | 'own' | 'network' | 'other' | null>(null);

  const openChat = (chatId: string) => router.replace(`/chat/${chatId}` as Href);
  const toChats = () => router.replace('/chats');

  // Already connected: go straight to the chat you share (CONN-13).
  const connectedChat = preview.data?.status === 'connected' ? preview.data.chatId : null;
  useEffect(() => {
    if (connectedChat) router.replace(`/chat/${connectedChat}` as Href);
  }, [connectedChat]);

  function connect() {
    if (!code || redeem.isPending) return;
    setFailure(null);
    redeem.mutate(code, {
      onSuccess: openChat,
      onError: (e) => {
        const reason = databaseErrorCode(e);
        if (reason === 'invite_expired') setFailure('expired');
        else if (reason === 'own_invite') setFailure('own');
        else setFailure(isNetworkError(e) ? 'network' : 'other');
      },
    });
  }

  const status = failure === 'expired' || failure === 'own' ? failure : preview.data?.status;

  let body;
  if (preview.isPending || connectedChat) {
    body = <StateView kind="loading" />;
  } else if (preview.isError) {
    body = (
      <StateView
        kind={isNetworkError(preview.error) ? 'offline' : 'error'}
        action={{ label: 'Try again', onPress: () => preview.refetch() }}
      />
    );
  } else if (status === 'expired') {
    body = (
      <StateView
        kind="empty"
        title="this invite has expired"
        message="ask for a new one"
        icon="link-off"
        action={{ label: 'Go to chats', onPress: toChats }}
      />
    );
  } else if (status === 'own') {
    body = (
      <View className="flex-1 justify-center gap-xl">
        <StateView
          kind="empty"
          title="this is your own invite"
          message="send it to your person"
          icon="favorite-border"
        />
        <ShareInviteButton />
        <Button variant="text" label="Go to chats" onPress={toChats} />
      </View>
    );
  } else {
    const inviter = preview.data?.inviter;
    const name = inviter ? personName(inviter) : 'someone';
    body = (
      <View className="flex-1 justify-center gap-xl">
        <Card className="items-center gap-md">
          <Avatar name={name} size={88} />
          <View className="items-center gap-xs">
            <Text variant="title-2" className="text-center" accessibilityRole="header">
              {name} wants to share moments with you
            </Text>
            {inviter ? <Text tone="muted">@{inviter.username}</Text> : null}
          </View>
        </Card>

        <View className="gap-sm">
          <Button label="Connect" fullWidth loading={redeem.isPending} onPress={connect} />
          {failure === 'network' || failure === 'other' ? (
            <Text
              variant="footnote"
              tone="error"
              className="text-center"
              accessibilityLiveRegion="polite"
            >
              {failure === 'network'
                ? "you're offline. try again in a moment"
                : "that didn't work. try again"}
            </Text>
          ) : null}
          <Button variant="text" label="Not now" onPress={toChats} />
        </View>

        {isOffIPhoneWeb() ? (
          <Text variant="footnote" tone="muted" className="text-center">
            Moment works here too, but the home-screen widget needs an iPhone
          </Text>
        ) : null}
      </View>
    );
  }

  return <Screen className="pb-2xl pt-lg">{body}</Screen>;
}
