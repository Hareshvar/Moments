import { router } from 'expo-router';
import { Modal, Pressable, ScrollView, Switch, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionRow, Divider, Row, Section } from '@/components/SettingsList';
import { Icon, PressableScale, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { personName } from '@/features/connections/api';
import { useSetWidgetChat } from '@/features/widget/api';
import { confirmAsync } from '@/lib/confirm';
import { isNetworkError } from '@/lib/errors';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import {
  chatTitle,
  useLeaveGroup,
  useSetChatPrivacy,
  useSetReplyLayout,
  type ChatSummary,
  type ReplyLayout,
} from './api';
import { ChatAvatar } from './ChatRow';

type Props = {
  chat: ChatSummary;
  visible: boolean;
  onClose: () => void;
};

const LAYOUTS: { value: ReplyLayout; label: string; hint: string }[] = [
  { value: 'single', label: 'one at a time', hint: 'a reply shows on its own, with "Replying to"' },
  {
    value: 'side_by_side',
    label: 'side by side',
    hint: 'a reply sits next to the photo it answers',
  },
];

/**
 * Settings for one chat, opened by tapping its name at the top: privacy mode, reply
 * layout, the widget, and for groups the members and "Leave group". Privacy and reply
 * layout are per chat and only ever change your own screen (PRIV-06, PAIR-05).
 */
export function ChatSettingsSheet({ chat, visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const palette = usePalette();
  const { session, profile } = useAuth();
  const myId = session?.user.id;
  const privacy = useSetChatPrivacy(myId);
  const layout = useSetReplyLayout(myId);
  const widget = useSetWidgetChat(myId);
  const leave = useLeaveGroup();
  const title = chatTitle(chat);
  const isGroup = chat.type === 'group';
  const onWidget = profile?.widget_chat_id === chat.id;

  const error = privacy.error ?? layout.error ?? widget.error ?? leave.error;
  const errorText = error
    ? isNetworkError(error)
      ? "you're offline. try again in a moment"
      : "couldn't save that. try again"
    : null;

  const leaveGroup = async () => {
    const ok = await confirmAsync({
      title: `leave ${title}?`,
      message: 'your photos stay for the others. someone will need to add you to a new group',
      confirmLabel: 'Leave',
      destructive: true,
    });
    if (!ok) return;
    leave.mutate(chat.id, {
      onSuccess: () => {
        onClose();
        router.replace('/chats');
      },
    });
  };

  return (
    <Modal
      visible={visible}
      transparent
      // Reduce Motion: the sheet fades in instead of sliding (A11Y-06).
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <Pressable
        className="flex-1 bg-black/40"
        onPress={onClose}
        accessibilityRole="button"
        accessibilityLabel="Close"
      />
      <View className="w-full self-center" style={{ maxWidth: maxContentWidth }}>
        <View
          className="rounded-t-card bg-light-background pt-md dark:bg-dark-background"
          style={{ paddingBottom: insets.bottom + 16, maxHeight: 640 }}
        >
          <View className="mb-md h-1 w-10 self-center rounded-full bg-light-surface-container dark:bg-dark-surface-container" />
          <ScrollView contentContainerStyle={{ gap: 20, paddingHorizontal: 16 }}>
            <View className="flex-row items-center gap-md">
              <ChatAvatar chat={chat} size={48} />
              <View className="min-w-0 flex-1">
                <Text variant="title-2" numberOfLines={1} accessibilityRole="header">
                  {title}
                </Text>
                {isGroup ? (
                  <Text variant="footnote" tone="muted" numberOfLines={2}>
                    {chat.others.length + 1} people · you,{' '}
                    {chat.others.map((p) => personName(p)).join(', ')}
                  </Text>
                ) : null}
              </View>
            </View>

            <Section
              footer={
                errorText ??
                (isGroup
                  ? `photos in ${title} stay frosted until you scratch them, here and on your widget. only changes your screen`
                  : `photos from ${title} stay frosted until you scratch them, here and on your widget. only changes your screen`)
              }
              footerTone={errorText ? 'error' : 'muted'}
            >
              <Row label={isGroup ? `blur photos in ${title}` : `blur photos from ${title}`}>
                <Switch
                  value={chat.myPrivacy}
                  onValueChange={(on) => privacy.mutate({ chatId: chat.id, on })}
                  trackColor={{ true: palette.success }}
                  accessibilityLabel={`Privacy mode for ${title}`}
                />
              </Row>
              <Divider />
              {onWidget ? (
                <Row label="on your widget">
                  <Icon name="check" size={22} color={palette.primary} />
                </Row>
              ) : (
                <ActionRow
                  label="show on my widget"
                  icon="widgets"
                  tone="primary"
                  disabled={widget.isPending}
                  onPress={() => widget.mutate(chat.id)}
                />
              )}
            </Section>

            <Section
              title="Replies"
              footer={LAYOUTS.find((l) => l.value === chat.myReplyLayout)?.hint}
            >
              {LAYOUTS.map((option, i) => {
                const selected = chat.myReplyLayout === option.value;
                return (
                  <View key={option.value}>
                    {i > 0 ? <Divider /> : null}
                    <PressableScale
                      scaleTo={0.99}
                      onPress={() =>
                        !selected && layout.mutate({ chatId: chat.id, layout: option.value })
                      }
                      accessibilityRole="radio"
                      accessibilityState={{ selected }}
                      accessibilityLabel={`Replies: ${option.label}`}
                    >
                      <Row label={option.label}>
                        {selected ? <Icon name="check" size={22} color={palette.primary} /> : null}
                      </Row>
                    </PressableScale>
                  </View>
                );
              })}
            </Section>

            {isGroup ? (
              <Section footer="anyone can leave. nobody can remove someone else">
                <ActionRow
                  label="Leave group"
                  tone="error"
                  icon="logout"
                  disabled={leave.isPending}
                  onPress={() => void leaveGroup()}
                />
              </Section>
            ) : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
