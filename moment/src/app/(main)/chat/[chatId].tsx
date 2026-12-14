import { router, useLocalSearchParams, type Href } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Button, Glass, StateView, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { chatTitle, useChat } from '@/features/chats/api';
import { isNetworkError } from '@/lib/errors';
import { maxContentWidth } from '@/theme/tokens';

/**
 * Chat screen, `chat_riya`. Phase 2 has the glass header and the empty state, so a
 * new connection has somewhere to land; Phase 3 adds photos, text and the bottom bar.
 */
export default function Chat() {
  const { chatId } = useLocalSearchParams<{ chatId: string }>();
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const chat = useChat(chatId, session?.user.id);

  const back = () => (router.canGoBack() ? router.back() : router.replace('/chats'));
  const title = chat.data ? chatTitle(chat.data) : '';

  let body;
  if (chat.isPending) {
    body = <StateView kind="loading" />;
  } else if (chat.isError) {
    body = (
      <StateView
        kind={isNetworkError(chat.error) ? 'offline' : 'error'}
        action={{ label: 'Try again', onPress: () => chat.refetch() }}
      />
    );
  } else if (!chat.data) {
    // Not found, or not yours: the row rules return nothing either way.
    body = (
      <StateView
        kind="empty"
        title="this chat isn't available"
        message="it may have been removed, or it isn't yours"
        icon="chat-bubble-outline"
        action={{ label: 'Back to chats', onPress: () => router.replace('/chats') }}
      />
    );
  } else {
    body = (
      <StateView
        kind="empty"
        title="no moments yet"
        message="send the first one"
        icon="photo-camera"
        action={{
          label: 'Send a moment',
          onPress: () => router.push(`/camera?chatId=${chat.data!.id}` as Href),
        }}
      />
    );
  }

  return (
    <View className="flex-1 bg-light-background dark:bg-dark-background">
      <Glass
        className="w-full"
        fillClassName="bg-light-background/80 dark:bg-dark-background/80"
        style={{ paddingTop: insets.top }}
      >
        <View
          className="w-full flex-row items-center gap-md self-center px-page-margin py-sm"
          style={{ maxWidth: maxContentWidth }}
        >
          <Button
            variant="icon"
            icon="arrow-back-ios-new"
            iconSize={22}
            accessibilityLabel="Back to chats"
            onPress={back}
          />
          {chat.data ? (
            <>
              <Avatar name={title} size={40} />
              <Text
                variant="headline"
                numberOfLines={1}
                accessibilityRole="header"
                className="flex-1"
              >
                {title}
              </Text>
            </>
          ) : null}
        </View>
      </Glass>

      <View
        className="w-full flex-1 self-center px-page-margin"
        style={{ maxWidth: maxContentWidth, paddingBottom: insets.bottom }}
      >
        {body}
      </View>
    </View>
  );
}
