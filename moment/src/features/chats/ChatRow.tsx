import { Image } from 'expo-image';
import { View } from 'react-native';

import { Avatar, Badge, Card, Text } from '@/components/ui';
import { personName } from '@/features/connections/api';
import { useSignedUrl } from '@/features/photos/signed-urls';
import { shortTime } from '@/lib/time';

import { chatTitle, type ChatPreview, type ChatSummary } from './api';

export type ChatRowProps = {
  chat: ChatSummary;
  onPress: () => void;
  /** Lilac dot, bold name and full-colour text, while a photo from them is unseen. */
  unread?: boolean;
  /** Newest message: a 24 pt thumbnail and its caption, or the text. */
  preview?: ChatPreview | null;
  /** Your user id, to word your own last message. */
  myId?: string;
};

/** The line under the name. */
function previewLine(preview: ChatPreview | null | undefined, myId: string | undefined): string {
  if (!preview) return 'no moments yet, send the first one';
  const mine = preview.senderId === myId;
  if (preview.deleted) return preview.kind === 'photo' ? 'moment deleted' : 'message deleted';
  if (preview.kind === 'text') return mine ? `you: ${preview.text ?? ''}` : (preview.text ?? '');
  if (preview.text) return preview.text;
  return mine ? 'you sent a moment' : 'sent a moment';
}

function PreviewThumb({ path }: { path: string }) {
  const { url } = useSignedUrl(path);
  return (
    <View className="h-6 w-6 overflow-hidden rounded-sm bg-light-surface-container dark:bg-dark-surface-container">
      {url ? (
        <Image
          source={{ uri: url }}
          contentFit="cover"
          transition={150}
          accessible={false}
          style={{ width: 24, height: 24 }}
        />
      ) : null}
    </View>
  );
}

/**
 * A chat's picture: the person, or for a group two avatars stacked corner to corner, as
 * in `chats_list`. 52 pt in the list, 40 pt in the chat header.
 */
export function ChatAvatar({ chat, size = 52 }: { chat: ChatSummary; size?: number }) {
  if (chat.type !== 'group') return <Avatar name={chatTitle(chat)} size={size} />;
  const [first, second] = chat.others;
  const small = Math.round(size * 0.62);
  return (
    <View
      className="relative shrink-0"
      style={{ width: size, height: size }}
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${chatTitle(chat)} group`}
    >
      <View className="absolute left-0 top-0">
        <Avatar name={first ? personName(first) : '?'} size={small} ring />
      </View>
      <View className="absolute bottom-0 right-0">
        <Avatar name={second ? personName(second) : '?'} size={small} ring />
      </View>
    </View>
  );
}

/** One `card-interactive` row in the chats list. */
export function ChatRow({ chat, onPress, unread = false, preview, myId }: ChatRowProps) {
  const title = chatTitle(chat);
  const time = shortTime(chat.lastActivityAt);
  const line = previewLine(preview, myId);

  return (
    <Card
      variant="interactive"
      onPress={onPress}
      accessibilityLabel={[title, unread ? 'unread moment' : null, line, time]
        .filter(Boolean)
        .join(', ')}
      accessibilityHint="Opens the chat"
    >
      <ChatAvatar chat={chat} size={52} />

      <View className="min-w-0 flex-1">
        <View className="flex-row items-center justify-between gap-sm">
          <Text
            variant="headline"
            weight={unread ? 700 : undefined}
            numberOfLines={1}
            className="shrink"
          >
            {title}
          </Text>
          <Text
            variant="footnote"
            tone={unread ? 'default' : 'muted'}
            weight={unread ? 600 : undefined}
            tabular
            className="shrink-0"
          >
            {time}
          </Text>
        </View>

        <View className="mt-xs flex-row items-center gap-sm">
          {preview?.thumbPath ? <PreviewThumb path={preview.thumbPath} /> : null}
          <Text
            variant="footnote"
            tone={unread ? 'default' : 'muted'}
            weight={unread ? 500 : undefined}
            numberOfLines={1}
            className="shrink"
          >
            {line}
          </Text>
        </View>
      </View>

      {unread ? <Badge variant="dot" /> : null}
    </Card>
  );
}
