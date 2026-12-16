import { Modal, Pressable, ScrollView, View } from 'react-native';
import { useReducedMotion } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Avatar, Glass, Icon, PressableScale, Text } from '@/components/ui';
import { chatTitle, type ChatSummary } from '@/features/chats/api';
import { colors, maxContentWidth } from '@/theme/tokens';

type Props = {
  visible: boolean;
  chats: ChatSummary[];
  selectedId: string;
  onSelect: (chatId: string) => void;
  onClose: () => void;
};

/** Who a moment goes to. Always dark, like the camera it opens from. */
export function RecipientSheet({ visible, chats, selectedId, onSelect, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const reduceMotion = useReducedMotion();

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
        <Glass
          scheme="dark"
          fillClassName="bg-dark-surface/90"
          className="rounded-t-card px-page-margin pt-lg"
          style={{ paddingBottom: insets.bottom + 16, maxHeight: 420 }}
        >
          <Text
            variant="headline"
            tone="none"
            accessibilityRole="header"
            className="pb-md text-center text-dark-on-surface"
          >
            send to
          </Text>
          <ScrollView>
            {chats.map((chat) => {
              const title = chatTitle(chat);
              const selected = chat.id === selectedId;
              return (
                <PressableScale
                  key={chat.id}
                  scaleTo={0.98}
                  onPress={() => onSelect(chat.id)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected }}
                  accessibilityLabel={title}
                  className="min-h-[56px] flex-row items-center gap-md rounded-card px-sm py-sm"
                >
                  <Avatar name={title} size={40} />
                  <Text tone="none" numberOfLines={1} className="flex-1 text-dark-on-surface">
                    {title}
                  </Text>
                  {selected ? (
                    <Icon name="check-circle" size={22} color={colors.dark.primary} />
                  ) : null}
                </PressableScale>
              );
            })}
          </ScrollView>
        </Glass>
      </View>
    </Modal>
  );
}
