import { Image } from 'expo-image';
import { View } from 'react-native';

import { Avatar, Badge, Card, Text } from '@/components/ui';
import { personName } from '@/features/connections/api';
import { shortTime } from '@/lib/time';

import { chatTitle, type ChatSummary } from './api';

export type ChatRowProps = {
  chat: ChatSummary;
  onPress: () => void;
  /** Lilac dot, bold name and full-colour text. Phase 4 fills this from unseen photos. */
  unread?: boolean;
  /** Latest moment: a 24 pt thumbnail and its caption. Phase 3 fills this. */
  preview?: { thumbUri: string | null; text: string | null } | null;
};

/** Group avatar: two 32 pt avatars, stacked corner to corner, as in `chats_list`. */
function StackedAvatars({ chat }: { chat: ChatSummary }) {
  const [first, second] = chat.others;
  return (
    <View
      className="relative h-[52px] w-[52px] shrink-0"
      accessible
      accessibilityRole="image"
      accessibilityLabel={`${chatTitle(chat)} group`}
    >
      <View className="absolute left-0 top-0">
        <Avatar name={first ? personName(first) : '?'} size={32} ring />
      </View>
      <View className="absolute bottom-0 right-0">
        <Avatar name={second ? personName(second) : '?'} size={32} ring />
      </View>
    </View>
  );
}

/** One `card-interactive` row in the chats list. */
export function ChatRow({ chat, onPress, unread = false, preview }: ChatRowProps) {
  const title = chatTitle(chat);
  const time = shortTime(chat.lastActivityAt);
  const previewText = preview?.text ?? null;

  return (
    <Card
      variant="interactive"
      onPress={onPress}
      accessibilityLabel={[title, unread ? 'unread moment' : null, time].filter(Boolean).join(', ')}
      accessibilityHint="Opens the chat"
    >
      {chat.type === 'group' ? <StackedAvatars chat={chat} /> : <Avatar name={title} size={52} />}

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
          {preview?.thumbUri ? (
            <Image
              source={{ uri: preview.thumbUri }}
              contentFit="cover"
              accessible={false}
              style={{ width: 24, height: 24, borderRadius: 8 }}
            />
          ) : null}
          <Text
            variant="footnote"
            tone={unread ? 'default' : 'muted'}
            weight={unread ? 500 : undefined}
            numberOfLines={1}
            className="shrink"
          >
            {preview ? (previewText ?? 'a moment') : 'no moments yet, send the first one'}
          </Text>
        </View>
      </View>

      {unread ? <Badge variant="dot" /> : null}
    </Card>
  );
}
