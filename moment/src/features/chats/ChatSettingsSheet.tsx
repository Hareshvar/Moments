import { Modal, Pressable, Switch, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionRow, Divider, Row, Section } from '@/components/SettingsList';
import { Avatar, Icon, Text } from '@/components/ui';
import { useAuth } from '@/features/auth/AuthProvider';
import { useSetWidgetChat } from '@/features/widget/api';
import { isNetworkError } from '@/lib/errors';
import { maxContentWidth } from '@/theme/tokens';
import { usePalette } from '@/theme/use-scheme';

import { chatTitle, useSetChatPrivacy, type ChatSummary } from './api';

type Props = {
  chat: ChatSummary;
  visible: boolean;
  onClose: () => void;
};

/**
 * Settings for one chat, opened by tapping its name at the top. Privacy mode lives here
 * because it's per chat (Architecture 2), so it stays easy to find with many chats.
 * Only ever changes your own screen (PRIV-06).
 */
export function ChatSettingsSheet({ chat, visible, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();
  const palette = usePalette();
  const { session, profile } = useAuth();
  const privacy = useSetChatPrivacy(session?.user.id);
  const widget = useSetWidgetChat(session?.user.id);
  const title = chatTitle(chat);
  const onWidget = profile?.widget_chat_id === chat.id;

  const error = privacy.error ?? widget.error;
  const errorText = error
    ? isNetworkError(error)
      ? "you're offline. try again in a moment"
      : "couldn't save that. try again"
    : null;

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
          className="gap-lg rounded-t-card bg-light-background px-page-margin pt-md dark:bg-dark-background"
          style={{ paddingBottom: insets.bottom + 16 }}
        >
          <View className="h-1 w-10 self-center rounded-full bg-light-surface-container dark:bg-dark-surface-container" />
          <View className="flex-row items-center gap-md">
            <Avatar name={title} size={48} />
            <Text variant="title-2" numberOfLines={1} className="flex-1" accessibilityRole="header">
              {title}
            </Text>
          </View>

          <Section
            footer={
              errorText ??
              `photos from ${title} stay frosted until you scratch them, here and on your widget. only changes your screen`
            }
            footerTone={errorText ? 'error' : 'muted'}
          >
            <Row label={`blur photos from ${title}`}>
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
        </View>
      </View>
    </Modal>
  );
}
